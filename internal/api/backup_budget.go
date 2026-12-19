package api

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"nexa-home/internal/db"
)

// A connection-local row follows SQLite commit and rollback. Reconnecting
// loses the row, and writes on other connections change data_version.
// Bulk writes and asset uploads refresh it from a complete snapshot.
func prepareBudget(ctx context.Context, tx *sql.Tx) error {
	_, err := tx.ExecContext(ctx, `CREATE TEMP TABLE IF NOT EXISTS portable_budget (
  id INTEGER PRIMARY KEY CHECK (id=1), bytes INTEGER NOT NULL, version INTEGER NOT NULL
 )`)
	return err
}

func recordBudget(ctx context.Context, tx *sql.Tx, size int) error {
	if size > MaxBackupBytes {
		return &problem{status: 409, code: "LIMIT_EXCEEDED", message: "Full configuration exceeds the 16 MiB portable backup budget"}
	}
	_, err := tx.ExecContext(ctx, "INSERT OR REPLACE INTO temp.portable_budget SELECT 1,?,data_version FROM pragma_data_version", size)
	return err
}

type catalogChange struct {
	previous any
	count    int // array length before insertion
}

func (c catalogChange) delta(current any) (int, error) {
	encoded, err := json.Marshal(current)
	if err != nil {
		return 0, err
	}
	if c.previous != nil {
		previous, err := json.Marshal(c.previous)
		return len(encoded) - len(previous), err
	}
	if c.count > 0 {
		return len(encoded) + 1, nil // comma between array elements
	}
	return len(encoded), nil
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
		if err := prepareBudget(ctx, tx); err != nil {
			return err
		}
		var size int
		err := tx.QueryRowContext(ctx, "SELECT bytes FROM temp.portable_budget, pragma_data_version WHERE version=data_version").Scan(&size)
		switch {
		case errors.Is(err, sql.ErrNoRows):
			if err := s.ensurePortable(ctx, tx); err != nil {
				return err
			}
		case err != nil:
			return err
		default:
			delta, err := change.delta(current)
			if err != nil {
				return err
			}
			if err := recordBudget(ctx, tx, size+delta); err != nil {
				return err
			}
		}
		return db.Audit(ctx, tx, time.Now(), action, kind, id)
	})
}
