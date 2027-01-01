package api

import (
	"context"
	"database/sql"
	"encoding/json"
	"net/http"
	"time"

	"nexa-home/internal/backup"
	"nexa-home/internal/db"
	"nexa-home/internal/repository"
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
			if err := backup.Invalidate(r.Context(), tx); err != nil {
				return err
			}
		default:
			if err := s.ensurePortable(r.Context(), tx); err != nil {
				return err
			}
		}
		s.searchIndex.Clear()
		s.publicChecks = nil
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
	return repository.Services(ctx, tx, id, limit, offset, nil)
}

func readServicePage(ctx context.Context, tx *sql.Tx, ids []string) ([]Service, error) {
	services, err := repository.Services(ctx, tx, "", len(ids), 0, ids)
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
