// Package repository reads service records and their associated links and tags.
package repository

import (
	"context"
	"database/sql"
	"strings"
)

type HealthCheck struct {
	URL             string `json:"url"`
	IntervalSeconds int    `json:"intervalSeconds"`
}

type ServiceFields struct {
	Name        string       `json:"name"`
	Description string       `json:"description"`
	CategoryID  *string      `json:"categoryId"`
	IconKind    string       `json:"iconKind"`
	IconValue   string       `json:"iconValue"`
	IconAssetID *string      `json:"iconAssetId"`
	Color       string       `json:"color"`
	OpenMode    string       `json:"openMode"`
	IsFavorite  bool         `json:"isFavorite"`
	IsVisible   bool         `json:"isVisible"`
	TagIDs      []string     `json:"tagIds"`
	HealthCheck *HealthCheck `json:"healthCheck,omitempty"`
}
type LinkInput struct {
	Label string `json:"label"`
	URL   string `json:"url"`
}
type Link struct {
	LinkInput
	ID string `json:"id"`
}
type Service struct {
	ServiceFields
	ID        string `json:"id"`
	Position  int    `json:"position"`
	CreatedAt string `json:"createdAt"`
	UpdatedAt string `json:"updatedAt"`
	Links     []Link `json:"links"`
}

// VisibleService applies to the services table aliased as s.
const VisibleService = "s.is_visible=1 AND (s.category_id IS NULL OR EXISTS (SELECT 1 FROM categories c WHERE c.id=s.category_id AND c.is_visible=1))"

func Homepage(ctx context.Context, tx *sql.Tx, authenticated bool) ([]Service, error) {
	return selectServices(ctx, tx, "", 0, 0, nil, true, !authenticated)
}

func Services(ctx context.Context, tx *sql.Tx, id string, limit, offset int, ids []string) ([]Service, error) {
	return selectServices(ctx, tx, id, limit, offset, ids, false, false)
}

func selectServices(ctx context.Context, tx *sql.Tx, id string, limit, offset int, ids []string, visible, primaryOnly bool) ([]Service, error) {
	where, childrenWhere := "", ""
	var args []any
	if visible {
		where = " WHERE " + VisibleService
		childrenWhere = " WHERE service_id IN (SELECT s.id FROM services s WHERE " + VisibleService + ")"
	} else if len(ids) > 0 {
		where = " WHERE s.id IN (" + strings.TrimSuffix(strings.Repeat("?,", len(ids)), ",") + ")"
		for _, key := range ids {
			args = append(args, key)
		}
	} else if id != "" {
		where = " WHERE s.id=?"
		childrenWhere = " WHERE service_id=?"
		args = []any{id}
	}
	query := `SELECT s.id,s.name,s.description,s.category_id,s.icon_kind,s.icon_value,s.icon_asset_id,s.color,s.open_mode,s.is_favorite,s.is_visible,s.position,s.created_at,s.updated_at,h.url,h.interval_seconds FROM services s LEFT JOIN service_health_checks h ON h.service_id=s.id` + where + " ORDER BY s.position,s.id"
	if limit > 0 {
		query += " LIMIT ? OFFSET ?"
		args = append(args, limit, offset)
	}
	rows, err := tx.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	values := make([]Service, 0, limit)
	index := make(map[string]int, limit)
	for rows.Next() {
		var value Service
		var checkURL sql.NullString
		var interval sql.NullInt64
		if err := rows.Scan(&value.ID, &value.Name, &value.Description, &value.CategoryID, &value.IconKind, &value.IconValue, &value.IconAssetID, &value.Color, &value.OpenMode, &value.IsFavorite, &value.IsVisible, &value.Position, &value.CreatedAt, &value.UpdatedAt, &checkURL, &interval); err != nil {
			rows.Close()
			return nil, err
		}
		if checkURL.Valid && interval.Valid {
			value.HealthCheck = &HealthCheck{URL: checkURL.String, IntervalSeconds: int(interval.Int64)}
		}
		value.Links = make([]Link, 0)
		value.TagIDs = make([]string, 0)
		index[value.ID] = len(values)
		values = append(values, value)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return nil, err
	}
	if len(values) == 0 {
		return values, nil
	}
	if limit > 0 {
		childrenWhere = " WHERE service_id IN (" + strings.TrimSuffix(strings.Repeat("?,", len(values)), ",") + ")"
		args = make([]any, len(values))
		for i, value := range values {
			args[i] = value.ID
		}
	}
	linksWhere := childrenWhere
	if primaryOnly {
		linksWhere += " AND label='primary'"
	}
	rows, err = tx.QueryContext(ctx, "SELECT id,service_id,label,url FROM service_links"+linksWhere+" ORDER BY service_id,position,id", args...)
	if err != nil {
		return nil, err
	}
	for rows.Next() {
		var link Link
		var serviceID string
		if err := rows.Scan(&link.ID, &serviceID, &link.Label, &link.URL); err != nil {
			rows.Close()
			return nil, err
		}
		if i, ok := index[serviceID]; ok {
			values[i].Links = append(values[i].Links, link)
		}
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return nil, err
	}
	rows, err = tx.QueryContext(ctx, "SELECT service_id,tag_id FROM service_tags"+childrenWhere+" ORDER BY service_id,tag_id", args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var serviceID, tagID string
		if err := rows.Scan(&serviceID, &tagID); err != nil {
			return nil, err
		}
		if i, ok := index[serviceID]; ok {
			values[i].TagIDs = append(values[i].TagIDs, tagID)
		}
	}
	return values, rows.Err()
}
