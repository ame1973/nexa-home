package api

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/csv"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"nexa-home/internal/auth"
	"nexa-home/internal/db"
	"nexa-home/internal/security"

	"github.com/google/uuid"
)

const maxServiceCSVBytes = 1 << 20
const maxServiceCSVBodyBytes = 6*maxServiceCSVBytes + 4096

type serviceCSVRow struct {
	Line      int      `json:"line"`
	Name      string   `json:"name"`
	URL       string   `json:"url"`
	Category  string   `json:"category"`
	Tags      []string `json:"tags"`
	Status    string   `json:"status"`
	ErrorCode string   `json:"errorCode"`
}

type serviceCSVPreview struct {
	Fingerprint   string          `json:"fingerprint"`
	Rows          []serviceCSVRow `json:"rows"`
	Ready         int             `json:"ready"`
	Duplicates    int             `json:"duplicates"`
	Invalid       int             `json:"invalid"`
	LimitExceeded bool            `json:"limitExceeded"`
}

func csvDisplay(value string, max int) string {
	runes := []rune(value)
	if len(runes) > max {
		return string(runes[:max]) + "…"
	}
	return value
}

func parseServiceCSV(raw string) ([]serviceCSVRow, error) {
	if len(raw) > maxServiceCSVBytes {
		return nil, &problem{status: http.StatusRequestEntityTooLarge, code: "LIMIT_EXCEEDED", message: "CSV exceeds the 1 MiB limit"}
	}
	if !utf8.ValidString(raw) {
		return nil, invalid("csv", "CSV must be valid UTF-8")
	}
	reader := csv.NewReader(strings.NewReader(strings.TrimPrefix(raw, string(rune(0xfeff)))))
	reader.FieldsPerRecord = -1
	header, err := reader.Read()
	if err != nil {
		return nil, invalid("csv", "CSV requires a header with name and url")
	}
	columns := make(map[string]int, len(header))
	for index, field := range header {
		field = strings.ToLower(strings.TrimSpace(field))
		if field != "name" && field != "url" && field != "category" && field != "tags" {
			return nil, invalid("csv", "Use only name, url, category and tags columns")
		}
		if _, exists := columns[field]; exists {
			return nil, invalid("csv", "CSV column names must be unique")
		}
		columns[field] = index
	}
	if _, ok := columns["name"]; !ok {
		return nil, invalid("csv", "CSV requires a name column")
	}
	if _, ok := columns["url"]; !ok {
		return nil, invalid("csv", "CSV requires a url column")
	}
	rows := make([]serviceCSVRow, 0)
	for {
		record, err := reader.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, invalid("csv", "CSV contains malformed quoting")
		}
		if len(rows) >= MaxServices {
			return nil, invalid("csv", "CSV contains more than 5000 rows")
		}
		line, _ := reader.FieldPos(0)
		row := serviceCSVRow{Line: line, Tags: []string{}, Status: "invalid"}
		if len(record) != len(header) {
			row.ErrorCode = "fields"
			rows = append(rows, row)
			continue
		}
		field := func(name string) string {
			if index, ok := columns[name]; ok {
				return strings.TrimSpace(record[index])
			}
			return ""
		}
		name, address, category, tags := field("name"), field("url"), field("category"), field("tags")
		row.Name, row.URL, row.Category = csvDisplay(name, 120), csvDisplay(address, 2048), csvDisplay(category, 80)
		switch {
		case !security.Text(name, 1, 80):
			row.ErrorCode = "name"
		case category != "" && !security.Text(category, 1, 50):
			row.ErrorCode = "category"
		default:
			normalized, err := security.URL(address)
			if err != nil {
				row.ErrorCode = "url"
				break
			}
			row.Name, row.URL, row.Category = name, normalized, category
			if tags != "" {
				if strings.Count(tags, ";") >= 20 {
					row.ErrorCode = "tags"
					break
				}
				seen := make(map[string]bool)
				for _, tag := range strings.Split(tags, ";") {
					tag = strings.TrimSpace(tag)
					key := nameKey(tag)
					if !security.Text(tag, 1, 32) || seen[key] {
						row.ErrorCode = "tags"
						break
					}
					seen[key] = true
					row.Tags = append(row.Tags, tag)
				}
			}
			if row.ErrorCode == "" {
				row.Status = "ready"
			}
		}
		rows = append(rows, row)
	}
	if len(rows) == 0 {
		return nil, invalid("csv", "CSV must contain at least one service row")
	}
	return rows, nil
}

func prepareServiceCSV(ctx context.Context, tx *sql.Tx, raw string) (serviceCSVPreview, error) {
	rows, err := parseServiceCSV(raw)
	if err != nil {
		return serviceCSVPreview{}, err
	}
	value, icons, background, err := configuration(ctx, tx)
	if err != nil {
		return serviceCSVPreview{}, err
	}
	size, err := storedPortableSize(value, icons, background)
	if err != nil {
		return serviceCSVPreview{}, err
	}
	value.ExportedAt = ""
	hash := sha256.New()
	fmt.Fprintf(hash, "%d:", len(raw))
	_, _ = io.WriteString(hash, raw)
	if err := json.NewEncoder(hash).Encode(value); err != nil {
		return serviceCSVPreview{}, err
	}
	fmt.Fprintf(hash, ":%d", size)
	result := serviceCSVPreview{Fingerprint: hex.EncodeToString(hash.Sum(nil)), Rows: rows}
	categories := make(map[string]Category, len(value.Categories))
	categoryKeys := make(map[string]string, len(value.Categories))
	tags := make(map[string]bool, len(value.Tags))
	urls := make(map[string]bool, len(value.Services))
	positions := make(map[string]int)
	maxCategoryPosition := -1
	for _, category := range value.Categories {
		key := nameKey(category.Name)
		categories[key] = category
		categoryKeys[category.ID] = key
		maxCategoryPosition = max(maxCategoryPosition, category.Position)
	}
	for _, tag := range value.Tags {
		tags[nameKey(tag.Name)] = true
	}
	for _, service := range value.Services {
		key := ""
		if service.CategoryID != nil {
			key = categoryKeys[*service.CategoryID]
		}
		if previous, ok := positions[key]; !ok || service.Position > previous {
			positions[key] = service.Position
		}
		for _, link := range service.Links {
			if link.Label == "primary" {
				urls[link.URL] = true
			}
		}
	}
	newCategories := make(map[string]bool)
	newTags := make(map[string]bool)
	for i := range result.Rows {
		row := &result.Rows[i]
		if row.Status != "ready" {
			result.Invalid++
			continue
		}
		if urls[row.URL] {
			row.Status = "duplicate"
			result.Duplicates++
			continue
		}
		urls[row.URL] = true
		result.Ready++
		key := nameKey(row.Category)
		if row.Category != "" {
			if _, exists := categories[key]; !exists {
				newCategories[key] = true
			}
		}
		position, exists := positions[key]
		if !exists {
			position = -1
		}
		if position >= MaxPosition {
			result.LimitExceeded = true
		} else {
			positions[key] = position + 1
		}
		for _, tag := range row.Tags {
			key := nameKey(tag)
			if !tags[key] {
				newTags[key] = true
			}
		}
	}
	if len(value.Services)+result.Ready > MaxServices || len(value.Categories)+len(newCategories) > MaxCatalogEntries || len(value.Tags)+len(newTags) > MaxCatalogEntries || int64(maxCategoryPosition)+int64(len(newCategories)) > int64(MaxPosition) {
		result.LimitExceeded = true
	}
	return result, nil
}

func (s *Server) previewServiceCSV(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	if _, err := queries(r); err != nil {
		return err
	}
	var input struct {
		CSV string `json:"csv"`
	}
	if err := s.decode(w, r, &input, maxServiceCSVBodyBytes); err != nil {
		return err
	}
	var preview serviceCSVPreview
	err := s.withTx(r.Context(), func(tx *sql.Tx) error {
		var err error
		preview, err = prepareServiceCSV(r.Context(), tx, input.CSV)
		return err
	})
	if err != nil {
		return err
	}
	return jsonResponse(w, http.StatusOK, preview)
}

func (s *Server) commitServiceCSV(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	if _, err := queries(r); err != nil {
		return err
	}
	var input struct {
		CSV         string `json:"csv"`
		Fingerprint string `json:"fingerprint"`
	}
	if err := s.decode(w, r, &input, maxServiceCSVBodyBytes); err != nil {
		return err
	}
	imported := 0
	err := s.mutate(r, "service.import", "service", "", func(tx *sql.Tx) error {
		preview, err := prepareServiceCSV(r.Context(), tx, input.CSV)
		if err != nil {
			return err
		}
		if preview.Fingerprint != input.Fingerprint {
			return conflict("Configuration changed; preview the CSV again")
		}
		if preview.LimitExceeded {
			return &problem{status: http.StatusConflict, code: "LIMIT_EXCEEDED", message: "Import exceeds a catalog or position limit"}
		}
		if preview.Ready == 0 {
			return invalid("csv", "No new valid services to import")
		}
		if err := insertServiceCSV(r.Context(), tx, preview.Rows); err != nil {
			return err
		}
		imported = preview.Ready
		return nil
	})
	if err != nil {
		return err
	}
	return jsonResponse(w, http.StatusOK, map[string]int{"imported": imported})
}

func insertServiceCSV(ctx context.Context, tx *sql.Tx, rows []serviceCSVRow) error {
	categories, err := readCategories(ctx, tx)
	if err != nil {
		return err
	}
	tags, err := readTags(ctx, tx)
	if err != nil {
		return err
	}
	services, err := readServices(ctx, tx, "")
	if err != nil {
		return err
	}
	categoryIDs := make(map[string]string, len(categories))
	tagIDs := make(map[string]string, len(tags))
	positions := make(map[string]int)
	categoryPosition := -1
	for _, category := range categories {
		categoryIDs[nameKey(category.Name)] = category.ID
		categoryPosition = max(categoryPosition, category.Position)
	}
	for _, tag := range tags {
		tagIDs[nameKey(tag.Name)] = tag.ID
	}
	for _, service := range services {
		key := ""
		if service.CategoryID != nil {
			key = *service.CategoryID
		}
		if previous, ok := positions[key]; !ok || service.Position > previous {
			positions[key] = service.Position
		}
	}
	now := db.Timestamp(time.Now())
	for _, row := range rows {
		if row.Status != "ready" {
			continue
		}
		var categoryID *string
		if row.Category != "" {
			key := nameKey(row.Category)
			id, ok := categoryIDs[key]
			if !ok {
				id = uuid.NewString()
				categoryPosition++
				if _, err := tx.ExecContext(ctx, `INSERT INTO categories(id,name,description,icon,position,is_visible,created_at,updated_at) VALUES(?,?,'','layout-grid',?,1,?,?)`, id, row.Category, categoryPosition, now, now); err != nil {
					return err
				}
				categoryIDs[key] = id
			}
			categoryID = &id
		}
		selectedTags := make([]string, 0, len(row.Tags))
		for _, tag := range row.Tags {
			key := nameKey(tag)
			id, ok := tagIDs[key]
			if !ok {
				id = uuid.NewString()
				if _, err := tx.ExecContext(ctx, "INSERT INTO tags(id,name,created_at) VALUES(?,?,?)", id, tag, now); err != nil {
					return err
				}
				tagIDs[key] = id
			}
			selectedTags = append(selectedTags, id)
		}
		input := ServiceInput{ServiceFields: ServiceFields{Name: row.Name, CategoryID: categoryID, IconKind: "lucide", IconValue: "app-window", Color: "#405B82", OpenMode: "new_tab", IsVisible: false, TagIDs: selectedTags}, Links: []LinkInput{{Label: "primary", URL: row.URL}}}
		if err := validateService(&input); err != nil {
			return err
		}
		key := ""
		if categoryID != nil {
			key = *categoryID
		}
		position, exists := positions[key]
		if !exists {
			position = -1
		}
		position++
		positions[key] = position
		id := uuid.NewString()
		if _, err := tx.ExecContext(ctx, `INSERT INTO services(id,name,description,category_id,icon_kind,icon_value,icon_asset_id,color,open_mode,is_favorite,is_visible,position,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, id, input.Name, input.Description, input.CategoryID, input.IconKind, input.IconValue, input.IconAssetID, input.Color, input.OpenMode, false, false, position, now, now); err != nil {
			return err
		}
		if _, err := tx.ExecContext(ctx, "INSERT INTO service_links(id,service_id,label,url,position) VALUES(?,?,'primary',?,0)", uuid.NewString(), id, input.Links[0].URL); err != nil {
			return err
		}
		for _, tagID := range selectedTags {
			if _, err := tx.ExecContext(ctx, "INSERT INTO service_tags(service_id,tag_id) VALUES(?,?)", id, tagID); err != nil {
				return err
			}
		}
	}
	return nil
}
