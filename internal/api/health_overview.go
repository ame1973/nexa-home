package api

import (
	"database/sql"
	"errors"
	"net/http"
	"time"

	"nexa-home/internal/auth"
	"nexa-home/internal/db"
)

type healthOverviewService struct {
	HealthDiagnostic
	Name      string `json:"name"`
	IsVisible bool   `json:"isVisible"`
}

type healthOverviewEvent struct {
	healthEvent
	ServiceID   string `json:"serviceId"`
	ServiceName string `json:"serviceName"`
}

type healthOverview struct {
	Services []healthOverviewService `json:"services"`
	Events   []healthOverviewEvent   `json:"events"`
}

func (s *Server) adminHealthOverview(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	if _, err := queries(r); err != nil {
		return err
	}
	result := healthOverview{Services: []healthOverviewService{}, Events: []healthOverviewEvent{}}
	err := s.withTx(r.Context(), func(tx *sql.Tx) error {
		rows, err := tx.QueryContext(r.Context(), `SELECT s.id,s.name,
			CASE WHEN s.is_visible=1 AND (s.category_id IS NULL OR c.is_visible=1) THEN 1 ELSE 0 END,
			h.url,h.interval_seconds FROM services s LEFT JOIN categories c ON c.id=s.category_id
			LEFT JOIN service_health_checks h ON h.service_id=s.id ORDER BY s.position,s.id`)
		if err != nil {
			return err
		}
		for rows.Next() {
			var item healthOverviewService
			var url sql.NullString
			var interval sql.NullInt64
			if err := rows.Scan(&item.ServiceID, &item.Name, &item.IsVisible, &url, &interval); err != nil {
				rows.Close()
				return err
			}
			if url.Valid != interval.Valid {
				rows.Close()
				return errors.New("stored health check configuration is incomplete")
			}
			if url.Valid {
				item.HealthDiagnostic = s.health.diagnostic(item.ServiceID, HealthCheck{URL: url.String, IntervalSeconds: int(interval.Int64)})
			} else {
				item.Status = "disabled"
			}
			result.Services = append(result.Services, item)
		}
		err = rows.Err()
		rows.Close()
		if err != nil {
			return err
		}
		rows, err = tx.QueryContext(r.Context(), `SELECT e.service_id,s.name,e.status,e.reason,e.http_status,e.occurred_at
			FROM service_health_events e JOIN services s ON s.id=e.service_id
			WHERE e.occurred_at>=? ORDER BY e.id DESC LIMIT ?`, db.Timestamp(time.Now().Add(-healthHistoryRetention)), maxHealthHistoryItems)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var item healthOverviewEvent
			if err := rows.Scan(&item.ServiceID, &item.ServiceName, &item.Status, &item.Reason, &item.HTTPStatus, &item.OccurredAt); err != nil {
				return err
			}
			result.Events = append(result.Events, item)
		}
		return rows.Err()
	})
	if err != nil {
		return err
	}
	return jsonResponse(w, http.StatusOK, result)
}
