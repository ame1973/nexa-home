// Package backup tracks the exact encoded size of the portable configuration.
package backup

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
)

const MaxBytes = 16 << 20

var ErrLimit = errors.New("Full configuration exceeds the 16 MiB portable backup budget")

// A connection-local row follows SQLite commit and rollback. Reconnecting
// loses the row, and writes on other connections change data_version.
// Bulk writes and asset uploads refresh it from a complete snapshot.
func prepareBudget(ctx context.Context, tx *sql.Tx) error {
	_, err := tx.ExecContext(ctx, `CREATE TEMP TABLE IF NOT EXISTS portable_budget (
  id INTEGER PRIMARY KEY CHECK (id=1), bytes INTEGER NOT NULL, version INTEGER NOT NULL
 )`)
	return err
}

func Store(ctx context.Context, tx *sql.Tx, size int) error {
	if err := prepareBudget(ctx, tx); err != nil {
		return err
	}
	return storePrepared(ctx, tx, size)
}

func storePrepared(ctx context.Context, tx *sql.Tx, size int) error {
	if size > MaxBytes {
		return ErrLimit
	}
	_, err := tx.ExecContext(ctx, "INSERT OR REPLACE INTO temp.portable_budget SELECT 1,?,data_version FROM pragma_data_version", size)
	return err
}

func Invalidate(ctx context.Context, tx *sql.Tx) error {
	_, err := tx.ExecContext(ctx, "DROP TABLE IF EXISTS temp.portable_budget")
	return err
}

// Apply adds one element or replaces its previous encoding. A false
// result without an error asks the caller to measure the full snapshot.
func Apply(ctx context.Context, tx *sql.Tx, previous, current any, count int) (bool, error) {
	if err := prepareBudget(ctx, tx); err != nil {
		return false, err
	}
	var size int
	err := tx.QueryRowContext(ctx, "SELECT bytes FROM temp.portable_budget, pragma_data_version WHERE version=data_version").Scan(&size)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	change, err := delta(previous, current, count)
	if err != nil {
		return false, err
	}
	return true, storePrepared(ctx, tx, size+change)
}

func delta(previous, current any, count int) (int, error) {
	encoded, err := json.Marshal(current)
	if err != nil {
		return 0, err
	}
	if previous != nil {
		before, err := json.Marshal(previous)
		return len(encoded) - len(before), err
	}
	if count > 0 {
		return len(encoded) + 1, nil // comma between array elements
	}
	return len(encoded), nil
}
