package health

import (
	"context"
	"database/sql"
	"time"
)

// Hour counts completed scheduled probes only. Missing hours have no samples.
type Hour struct {
	Hour      int64 `json:"hour"`
	Checks    int64 `json:"checks"`
	Successes int64 `json:"successes"`
	ElapsedUS int64 `json:"elapsedUs"`
}

const Hours = 30 * 24

func (h *Hour) Add(other Hour) {
	h.Checks += other.Checks
	h.Successes += other.Successes
	h.ElapsedUS += other.ElapsedUS
}

// Pending is owned by one monitored endpoint. A short write batch avoids
// committing a SQLite transaction per probe on high-frequency installations.
type Pending map[int64]Hour

func (p Pending) Record(now time.Time, ok bool, elapsed time.Duration) {
	hour := now.Unix() / 3600
	sample := p[hour]
	sample.Hour = hour
	sample.Checks++
	if ok {
		sample.Successes++
	}
	sample.ElapsedUS += elapsed.Microseconds()
	p[hour] = sample
	for key := range p {
		if key <= hour-Hours {
			delete(p, key)
		}
	}
}

func Flush(ctx context.Context, database *sql.DB, now time.Time, pending map[string]Pending) error {
	tx, err := database.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	cutoff := now.Unix()/3600 - Hours
	if _, err = tx.ExecContext(ctx, "DELETE FROM service_health_hours WHERE hour<=?", cutoff); err != nil {
		return err
	}
	stmt, err := tx.PrepareContext(ctx, `INSERT INTO service_health_hours(service_id,hour,checks,successes,elapsed_us)
 VALUES(?,?,?,?,?) ON CONFLICT(service_id,hour) DO UPDATE SET checks=checks+excluded.checks,
 successes=successes+excluded.successes,elapsed_us=elapsed_us+excluded.elapsed_us`)
	if err != nil {
		return err
	}
	defer stmt.Close()
	for id, buckets := range pending {
		for _, v := range buckets {
			if v.Hour <= cutoff {
				continue
			}
			if _, err = stmt.ExecContext(ctx, id, v.Hour, v.Checks, v.Successes, v.ElapsedUS); err != nil {
				return err
			}
		}
	}
	return tx.Commit()
}

func History(ctx context.Context, database *sql.DB, id string, now time.Time, p Pending) ([]Hour, error) {
	end := now.Unix() / 3600
	start := end - Hours + 1
	rows, err := database.QueryContext(ctx, "SELECT hour,checks,successes,elapsed_us FROM service_health_hours WHERE service_id=? AND hour BETWEEN ? AND ?", id, start, end)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	history := make(map[int64]Hour)
	for rows.Next() {
		var h Hour
		if err := rows.Scan(&h.Hour, &h.Checks, &h.Successes, &h.ElapsedUS); err != nil {
			return nil, err
		}
		history[h.Hour] = h
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	result := make([]Hour, 0, len(history)+len(p))
	for i := start; i <= end; i++ {
		h := history[i]
		h.Hour = i
		h.Add(p[i])
		if h.Checks > 0 {
			result = append(result, h)
		}
	}
	return result, nil
}
