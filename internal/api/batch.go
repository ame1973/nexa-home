package api

import (
	"database/sql"
	"net/http"
	"time"

	"nexa-home/internal/auth"
	"nexa-home/internal/db"
)

type batchServiceItem struct {
	ID        string `json:"id"`
	UpdatedAt string `json:"updatedAt"`
}

type batchServiceInput struct {
	Items    []batchServiceItem `json:"items"`
	Action   string             `json:"action"`
	TargetID *string            `json:"targetId"`
}

func (s *Server) batchServices(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	var input batchServiceInput
	if err := s.decode(w, r, &input, 1<<20); err != nil {
		return err
	}
	seen := make(map[string]bool, len(input.Items))
	for _, item := range input.Items {
		if seen[item.ID] {
			return invalid("items", "Each service must appear only once")
		}
		seen[item.ID] = true
	}
	needsTag := input.Action == "addTag" || input.Action == "removeTag"
	if (needsTag && input.TargetID == nil) || ((input.Action == "show" || input.Action == "hide") && input.TargetID != nil) {
		return invalid("targetId", "The selected action requires a matching target")
	}
	err := s.mutate(r, "service.batch", "service", "", func(tx *sql.Tx) error {
		if input.TargetID != nil {
			table := "tags"
			if input.Action == "category" {
				table = "categories"
			}
			var found bool
			if err := tx.QueryRowContext(r.Context(), "SELECT EXISTS(SELECT 1 FROM "+table+" WHERE id=?)", *input.TargetID).Scan(&found); err != nil {
				return err
			}
			if !found {
				return conflict("The target no longer exists")
			}
		}
		position := -1
		if input.Action == "category" {
			if err := tx.QueryRowContext(r.Context(), "SELECT COALESCE(MAX(position),-1) FROM services WHERE category_id IS ?", input.TargetID).Scan(&position); err != nil {
				return err
			}
		}
		now := db.Timestamp(time.Now())
		for _, item := range input.Items {
			var category sql.NullString
			var updated string
			if err := tx.QueryRowContext(r.Context(), "SELECT category_id,updated_at FROM services WHERE id=?", item.ID).Scan(&category, &updated); err != nil {
				if err == sql.ErrNoRows {
					return conflict("A selected service no longer exists")
				}
				return err
			}
			if updated != item.UpdatedAt {
				return conflict("A selected service changed; reload before applying")
			}
			switch input.Action {
			case "category":
				same := (input.TargetID == nil && !category.Valid) || (input.TargetID != nil && category.Valid && *input.TargetID == category.String)
				if !same {
					if position >= MaxPosition {
						return conflict("Reorder the target category before moving services")
					}
					position++
					if _, err := tx.ExecContext(r.Context(), "UPDATE services SET category_id=?,position=?,updated_at=? WHERE id=?", input.TargetID, position, now, item.ID); err != nil {
						return err
					}
				}
			case "show", "hide":
				if _, err := tx.ExecContext(r.Context(), "UPDATE services SET is_visible=?,updated_at=? WHERE id=?", input.Action == "show", now, item.ID); err != nil {
					return err
				}
			case "addTag":
				if _, err := tx.ExecContext(r.Context(), "INSERT OR IGNORE INTO service_tags(service_id,tag_id) VALUES(?,?)", item.ID, *input.TargetID); err != nil {
					return err
				}
				var count int
				if err := tx.QueryRowContext(r.Context(), "SELECT COUNT(*) FROM service_tags WHERE service_id=?", item.ID).Scan(&count); err != nil {
					return err
				}
				if count > 20 {
					return conflict("A selected service would exceed the tag limit")
				}
			case "removeTag":
				if _, err := tx.ExecContext(r.Context(), "DELETE FROM service_tags WHERE service_id=? AND tag_id=?", item.ID, *input.TargetID); err != nil {
					return err
				}
			}
			if input.Action == "addTag" || input.Action == "removeTag" {
				if _, err := tx.ExecContext(r.Context(), "UPDATE services SET updated_at=? WHERE id=?", now, item.ID); err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		return err
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}
