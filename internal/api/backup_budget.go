package api

import (
	"database/sql"
	"errors"
	"net/http"
	"time"

	"nexa-home/internal/backup"
	"nexa-home/internal/db"
)

func budgetError(err error) error {
	if errors.Is(err, backup.ErrLimit) {
		return &problem{status: 409, code: "LIMIT_EXCEEDED", message: err.Error()}
	}
	return err
}

type catalogChange struct {
	previous any
	count    int // array length before insertion
}

// saveItem is for writes affecting exactly one exported array element.
// The caller supplies its complete representation, including nested records.
func (s *Server) saveItem(r *http.Request, action, kind, id string, current any, fn func(*sql.Tx, *catalogChange) error) error {
	ctx := r.Context()
	return s.withTx(ctx, func(tx *sql.Tx) error {
		var change catalogChange
		if err := fn(tx, &change); err != nil {
			return err
		}
		if change.previous == nil && change.count >= MaxCatalogEntries {
			return &problem{status: 409, code: "LIMIT_EXCEEDED", message: "Configuration exceeds a catalog or icon count limit"}
		}
		applied, err := backup.Apply(ctx, tx, change.previous, current, change.count)
		if err != nil {
			return budgetError(err)
		}
		if !applied {
			if err := s.ensurePortable(ctx, tx); err != nil {
				return err
			}
		}
		s.searchIndex.Clear()
		s.publicChecks = nil
		return db.Audit(ctx, tx, time.Now(), action, kind, id)
	})
}
