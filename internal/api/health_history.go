package api

import (
	"context"
	"database/sql"
	"net/http"
	"time"

	"nexa-home/internal/auth"
	"nexa-home/internal/db"
)

const (
	healthHistoryRetention = 7 * 24 * time.Hour
	maxHealthEvents        = 10000
	maxHealthHistoryItems  = 100
)

type healthEvent struct {
	Status     string  `json:"status"`
	Reason     *string `json:"reason"`
	HTTPStatus *int    `json:"httpStatus"`
	OccurredAt string  `json:"occurredAt"`
}

func pruneHealthHistory(ctx context.Context, tx *sql.Tx, now time.Time) error {
	if _, err := tx.ExecContext(ctx, "DELETE FROM service_health_events WHERE occurred_at < ?", db.Timestamp(now.Add(-healthHistoryRetention))); err != nil {
		return err
	}
	_, err := tx.ExecContext(ctx, "DELETE FROM service_health_events WHERE id <= (SELECT MAX(id)-? FROM service_health_events)", maxHealthEvents)
	return err
}

func recordHealthStarts(ctx context.Context, tx *sql.Tx) error {
	now := time.Now()
	if _, err := tx.ExecContext(ctx, `INSERT INTO service_health_events(service_id,status,reason,occurred_at)
 SELECT service_id,'unknown','started',? FROM service_health_checks`, db.Timestamp(now)); err != nil {
		return err
	}
	return pruneHealthHistory(ctx, tx, now)
}

func insertHealthEvent(ctx context.Context, tx *sql.Tx, id, status, reason string, httpStatus int, now time.Time) error {
	var reasonValue any
	var httpValue any
	if reason != "" {
		reasonValue = reason
	}
	if httpStatus != 0 {
		httpValue = httpStatus
	}
	if _, err := tx.ExecContext(ctx, "INSERT INTO service_health_events(service_id,status,reason,http_status,occurred_at) VALUES(?,?,?,?,?)", id, status, reasonValue, httpValue, db.Timestamp(now)); err != nil {
		return err
	}
	return pruneHealthHistory(ctx, tx, now)
}

func (s *Server) adminHealthHistory(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	if _, err := queries(r); err != nil {
		return err
	}
	result := make([]healthEvent, 0)
	err := s.withTx(r.Context(), func(tx *sql.Tx) error {
		var found bool
		if err := tx.QueryRowContext(r.Context(), "SELECT EXISTS(SELECT 1 FROM services WHERE id=?)", r.PathValue("id")).Scan(&found); err != nil {
			return err
		}
		if !found {
			return missing()
		}
		rows, err := tx.QueryContext(r.Context(), `SELECT status,reason,http_status,occurred_at FROM service_health_events
			WHERE service_id=? AND occurred_at>=? ORDER BY id DESC LIMIT ?`, r.PathValue("id"), db.Timestamp(time.Now().Add(-healthHistoryRetention)), maxHealthHistoryItems)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var event healthEvent
			if err := rows.Scan(&event.Status, &event.Reason, &event.HTTPStatus, &event.OccurredAt); err != nil {
				return err
			}
			result = append(result, event)
		}
		return rows.Err()
	})
	if err != nil {
		return err
	}
	return jsonResponse(w, http.StatusOK, result)
}
