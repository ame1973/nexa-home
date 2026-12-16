package api

import (
	"context"
	"database/sql"
	"net/http"
	"time"

	"nexa-home/internal/auth"
	"nexa-home/internal/db"
)

const maxMaintenance = 30 * 24 * time.Hour

type maintenanceResponse struct {
	Until *string `json:"until"`
}

// The map is accessed under mu and changed under gate, like monitor observations.
// Keeping a window until its cleanup succeeds also suppresses already queued events.
func (m *healthMonitor) allowNotification(event notificationEvent) bool {
	if event.ServiceID == nil { // Test notifications are not associated with a service.
		return true
	}
	m.mu.RLock()
	defer m.mu.RUnlock()
	entry := m.services[*event.ServiceID]
	return entry != nil && entry == event.source && entry.generation == event.generation && m.maintenance[*event.ServiceID] == nil
}

func (m *healthMonitor) maintenancePrior(id string) bool {
	m.mu.RLock()
	defer m.mu.RUnlock()
	if window := m.maintenance[id]; window != nil {
		return window.priorDown
	}
	if entry := m.services[id]; entry != nil {
		return entry.notificationState == "down" || (entry.reconcile && entry.priorDown)
	}
	return false
}

func (m *healthMonitor) scheduleMaintenance(id string, until time.Time, priorDown bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if previous := m.maintenance[id]; previous != nil {
		previous.cancel()
	}
	if entry := m.services[id]; entry != nil {
		entry.generation++ // Invalidate previously queued notifications, even after expiry.
	}
	ctx, cancel := context.WithCancel(m.ctx)
	window := &maintenanceWindow{until: until, priorDown: priorDown, cancel: cancel}
	m.maintenance[id] = window
	m.workers.Add(1)
	go func() {
		defer m.workers.Done()
		delay := time.Until(until)
		if delay < 0 {
			delay = 0
		}
		timer := time.NewTimer(delay)
		defer timer.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-timer.C:
				if m.expireMaintenance(ctx, id, window) {
					return
				}
				timer.Reset(5 * time.Second)
			}
		}
	}()
}

func (m *healthMonitor) expireMaintenance(ctx context.Context, id string, window *maintenanceWindow) bool {
	m.gate.Lock()
	defer m.gate.Unlock()
	if ctx.Err() != nil {
		return true
	}
	m.mu.RLock()
	current := m.maintenance[id] == window
	m.mu.RUnlock()
	if !current {
		return true
	}
	if _, err := m.database.ExecContext(ctx, "DELETE FROM service_notification_maintenance WHERE service_id=? AND until_at=?", id, db.Timestamp(window.until)); err != nil {
		if ctx.Err() == nil {
			m.logger.WarnContext(ctx, "maintenance expiry could not be saved")
		}
		return ctx.Err() != nil
	}
	m.finishMaintenance(id, true)
	return true
}

// Caller holds gate. Recheck immediately and apply the normal confirmation
// thresholds, rather than sending an alert based on a stale cached status.
func (m *healthMonitor) finishMaintenance(id string, reconcile bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	window := m.maintenance[id]
	if window == nil {
		return
	}
	window.cancel()
	delete(m.maintenance, id)
	if entry := m.services[id]; reconcile && entry != nil {
		entry.reconcile, entry.priorDown = true, window.priorDown
		entry.notificationState = "unknown"
		entry.failureStreak, entry.recoveryStreak = 0, 0
		select {
		case entry.wakeup <- struct{}{}:
		default:
		}
	}
}

func (s *Server) getMaintenance(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	if _, err := queries(r); err != nil {
		return err
	}
	var until sql.NullString
	if err := s.database.QueryRowContext(r.Context(), `SELECT m.until_at FROM services s
		LEFT JOIN service_notification_maintenance m ON m.service_id=s.id WHERE s.id=?`, r.PathValue("id")).Scan(&until); err != nil {
		return err
	}
	var value *string
	if until.Valid {
		value = &until.String
	}
	return jsonResponse(w, http.StatusOK, maintenanceResponse{Until: value})
}

func (s *Server) putMaintenance(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	if _, err := queries(r); err != nil {
		return err
	}
	var input struct {
		Until string `json:"until"`
	}
	if err := s.decode(w, r, &input, JSONLimit); err != nil {
		return err
	}
	until, err := time.Parse(time.RFC3339Nano, input.Until)
	now := time.Now()
	if err != nil || !until.After(now) || until.After(now.Add(maxMaintenance)) {
		return invalid("until", "Choose a future time within 30 days")
	}
	id := r.PathValue("id")
	s.healthMu.Lock()
	defer s.healthMu.Unlock()
	priorDown := s.health.maintenancePrior(id)
	stamp := db.Timestamp(until)
	err = s.mutate(r, "maintenance.start", "service", id, func(tx *sql.Tx) error {
		var monitored bool
		if err := tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM service_health_checks WHERE service_id=s.id) FROM services s WHERE s.id=?`, id).Scan(&monitored); err != nil {
			return err
		}
		if !monitored {
			return conflict("Enable monitoring before pausing notifications")
		}
		_, err := tx.ExecContext(r.Context(), `INSERT INTO service_notification_maintenance(service_id,until_at,prior_down) VALUES(?,?,?)
			ON CONFLICT(service_id) DO UPDATE SET until_at=excluded.until_at,prior_down=excluded.prior_down`, id, stamp, priorDown)
		return err
	})
	if err != nil {
		return err
	}
	s.health.scheduleMaintenance(id, until, priorDown)
	return jsonResponse(w, http.StatusOK, maintenanceResponse{Until: &stamp})
}

func (s *Server) deleteMaintenance(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	if _, err := queries(r); err != nil {
		return err
	}
	id := r.PathValue("id")
	s.healthMu.Lock()
	defer s.healthMu.Unlock()
	err := s.mutate(r, "maintenance.end", "service", id, func(tx *sql.Tx) error {
		var exists bool
		if err := tx.QueryRowContext(r.Context(), "SELECT EXISTS(SELECT 1 FROM services WHERE id=?)", id).Scan(&exists); err != nil {
			return err
		}
		if !exists {
			return missing()
		}
		_, err := tx.ExecContext(r.Context(), "DELETE FROM service_notification_maintenance WHERE service_id=?", id)
		return err
	})
	if err != nil {
		return err
	}
	s.health.finishMaintenance(id, true)
	w.WriteHeader(http.StatusNoContent)
	return nil
}
