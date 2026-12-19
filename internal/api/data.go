package api

import (
	"context"
	"database/sql"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"nexa-home/internal/db"
)

func (s *Server) withTx(ctx context.Context, fn func(*sql.Tx) error) error {
	tx, err := s.database.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err := fn(tx); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *Server) mutate(r *http.Request, action, targetType, targetID string, fn func(*sql.Tx) error) error {
	return s.withTx(r.Context(), func(tx *sql.Tx) error {
		if err := fn(tx); err != nil {
			return err
		}
		// Cascading deletes only shrink the export. Recount on the next write.
		switch action {
		case "category.delete", "service.delete", "tag.delete", "asset.delete":
			if _, err := tx.ExecContext(r.Context(), "DROP TABLE IF EXISTS temp.portable_budget"); err != nil {
				return err
			}
		default:
			if err := s.ensurePortable(r.Context(), tx); err != nil {
				return err
			}
		}
		return db.Audit(r.Context(), tx, time.Now(), action, targetType, targetID)
	})
}

func readSettings(ctx context.Context, tx *sql.Tx) (Settings, error) {
	var value Settings
	var theme string
	err := tx.QueryRowContext(ctx, `SELECT site_title,site_subtitle,access_mode,theme,accent,card_density,glass_enabled,theme_preset,layout_preset,custom_theme,custom_css,COALESCE((SELECT sha256 FROM site_background WHERE id=1),''),revision,updated_at FROM app_settings WHERE id=1`).Scan(
		&value.SiteTitle, &value.SiteSubtitle, &value.AccessMode, &value.Theme, &value.Accent, &value.CardDensity, &value.GlassEnabled, &value.ThemePreset, &value.LayoutPreset, &theme, &value.CustomCSS, &value.BackgroundImage, &value.Revision, &value.UpdatedAt)
	if err == nil {
		err = json.Unmarshal([]byte(theme), &value.CustomTheme)
	}
	return value, err
}

func readCategories(ctx context.Context, tx *sql.Tx) ([]Category, error) {
	rows, err := tx.QueryContext(ctx, `SELECT id,name,description,icon,position,is_visible,created_at,updated_at FROM categories ORDER BY position,id`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	values := make([]Category, 0)
	for rows.Next() {
		var value Category
		if err := rows.Scan(&value.ID, &value.Name, &value.Description, &value.Icon, &value.Position, &value.IsVisible, &value.CreatedAt, &value.UpdatedAt); err != nil {
			return nil, err
		}
		values = append(values, value)
	}
	return values, rows.Err()
}

func readTags(ctx context.Context, tx *sql.Tx) ([]Tag, error) {
	rows, err := tx.QueryContext(ctx, "SELECT id,name,created_at FROM tags ORDER BY name COLLATE NOCASE,id")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	values := make([]Tag, 0)
	for rows.Next() {
		var value Tag
		if err := rows.Scan(&value.ID, &value.Name, &value.CreatedAt); err != nil {
			return nil, err
		}
		values = append(values, value)
	}
	return values, rows.Err()
}

// readServices uses three bounded queries, not one query per link or tag.
func readServices(ctx context.Context, tx *sql.Tx, id string) ([]Service, error) {
	return readServicesLimited(ctx, tx, id, 0, 0)
}

func readServicesLimited(ctx context.Context, tx *sql.Tx, id string, limit, offset int) ([]Service, error) {
	return selectServices(ctx, tx, id, limit, offset, nil)
}

func readServicePage(ctx context.Context, tx *sql.Tx, ids []string) ([]Service, error) {
	services, err := selectServices(ctx, tx, "", len(ids), 0, ids)
	if err != nil {
		return nil, err
	}
	if len(services) != len(ids) {
		return nil, sql.ErrNoRows
	}
	index := make(map[string]Service, len(ids))
	for _, service := range services {
		index[service.ID] = service
	}
	for i, id := range ids {
		services[i] = index[id]
	}
	return services, nil
}

func selectServices(ctx context.Context, tx *sql.Tx, id string, limit, offset int, ids []string) ([]Service, error) {
	where, childrenWhere := "", ""
	var args []any
	if len(ids) > 0 {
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
	if limit > 0 {
		if len(values) == 0 {
			return values, nil
		}
		childrenWhere = " WHERE service_id IN (" + strings.TrimSuffix(strings.Repeat("?,", len(values)), ",") + ")"
		args = make([]any, len(values))
		for i, value := range values {
			args[i] = value.ID
		}
	}
	rows, err = tx.QueryContext(ctx, "SELECT id,service_id,label,url FROM service_links"+childrenWhere+" ORDER BY position,id", args...)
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
	rows, err = tx.QueryContext(ctx, "SELECT service_id,tag_id FROM service_tags"+childrenWhere+" ORDER BY tag_id", args...)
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

func changed(result sql.Result, err error) error {
	if err != nil {
		return err
	}
	count, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if count == 0 {
		return missing()
	}
	return nil
}
