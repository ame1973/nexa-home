package api

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"nexa-home/internal/auth"
	"nexa-home/internal/config"
	"nexa-home/internal/db"
	"nexa-home/internal/health"
	"nexa-home/internal/notification"
	"nexa-home/internal/repository"
)

const (
	maxConcurrentHealthChecks = config.DefaultHealthConcurrency
	maxConcurrentHealthTests  = 4
)

type monitoredService struct {
	pending        health.Pending
	config         HealthCheck
	cancel         context.CancelFunc
	status         string
	recordedStatus string
	tracker        notification.Tracker
	wakeup         func()
	// Pause changes invalidate queued notifications; only ending a pause invalidates probes.
	notificationGeneration uint64
	probeGeneration        uint64
	checkedAt              time.Time
	reason                 string
	httpStatus             int
}

type maintenanceWindow struct {
	until     time.Time
	priorDown bool
	cancel    context.CancelFunc
}

type healthMonitor struct {
	ctx           context.Context
	cancel        context.CancelFunc
	scheduler     *health.Scheduler
	database      *sql.DB
	gate          *sync.Mutex
	logger        *slog.Logger
	notifications *notification.Dispatcher
	client        *http.Client
	testSlots     chan struct{}

	mu          sync.RWMutex
	services    map[string]*monitoredService
	maintenance map[string]*maintenanceWindow
	workers     sync.WaitGroup
}

func newHealthMonitor(ctx context.Context, database *sql.DB, gate *sync.Mutex, logger *slog.Logger, notifications *notification.Dispatcher, concurrency int) (*healthMonitor, error) {
	if concurrency == 0 {
		concurrency = maxConcurrentHealthChecks
	}
	if concurrency < 1 || concurrency > config.MaxHealthConcurrency {
		return nil, errors.New("invalid health concurrency")
	}
	rows, err := database.QueryContext(ctx, "SELECT service_id,url,interval_seconds FROM service_health_checks")
	if err != nil {
		return nil, err
	}
	checks := make(map[string]HealthCheck)
	for rows.Next() {
		var id string
		var check HealthCheck
		if err := rows.Scan(&id, &check.URL, &check.IntervalSeconds); err != nil {
			rows.Close()
			return nil, err
		}
		original := check.URL
		if err := validateHealthCheck(&check); err != nil || check.URL != original {
			rows.Close()
			return nil, errors.New("stored health check configuration is invalid")
		}
		checks[id] = check
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return nil, err
	}

	rows, err = database.QueryContext(ctx, "SELECT service_id,until_at,prior_down FROM service_notification_maintenance")
	if err != nil {
		return nil, err
	}
	type savedWindow struct {
		id        string
		until     time.Time
		priorDown bool
	}
	var saved []savedWindow
	for rows.Next() {
		var id, stamp string
		var priorDown bool
		if err := rows.Scan(&id, &stamp, &priorDown); err != nil {
			rows.Close()
			return nil, err
		}
		until, err := time.Parse(time.RFC3339Nano, stamp)
		if err != nil {
			rows.Close()
			return nil, errors.New("stored maintenance window is invalid")
		}
		saved = append(saved, savedWindow{id, until, priorDown})
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return nil, err
	}

	tx, err := database.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	if err := recordHealthStarts(ctx, tx); err != nil {
		tx.Rollback()
		return nil, err
	}
	if err := tx.Commit(); err != nil {
		return nil, err
	}

	workerContext, cancel := context.WithCancel(ctx)
	monitor := &healthMonitor{
		ctx:           workerContext,
		cancel:        cancel,
		scheduler:     health.NewScheduler(workerContext, concurrency),
		database:      database,
		gate:          gate,
		logger:        logger,
		notifications: notifications,
		client:        health.NewClient(),
		testSlots:     make(chan struct{}, maxConcurrentHealthTests),
		services:      make(map[string]*monitoredService),
		maintenance:   make(map[string]*maintenanceWindow),
	}
	// Prevent probes and expired windows from observing a partially loaded state.
	gate.Lock()
	for _, window := range saved {
		monitor.scheduleMaintenance(window.id, window.until, window.priorDown)
	}
	monitor.mu.Lock()
	for id, check := range checks {
		monitor.startLocked(id, check, true)
	}
	monitor.mu.Unlock()
	gate.Unlock()
	monitor.workers.Add(1)
	go monitor.flushLoop()
	return monitor, nil
}

func (m *healthMonitor) startLocked(id string, check HealthCheck, bulk bool) {
	entry := &monitoredService{pending: make(health.Pending), config: check, status: "unknown", tracker: m.notifications.NewTracker()}
	var delay time.Duration
	if bulk {
		// Starts were recorded together. Spread the first probes over up to
		// five seconds to avoid a burst when loading a large configuration.
		entry.recordedStatus = "unknown"
		delay = min(time.Duration(len(m.services))*time.Millisecond, 5*time.Second)
	}
	m.services[id] = entry
	first := !bulk
	entry.cancel, entry.wakeup = m.scheduler.ScheduleWithWake(delay, time.Duration(check.IntervalSeconds)*time.Second, func(ctx context.Context, lag time.Duration) {
		if first {
			m.observe(ctx, id, entry, "unknown", "started", 0, true)
			first = false
		}
		m.mu.RLock()
		probeGeneration := entry.probeGeneration
		m.mu.RUnlock()
		started := time.Now()
		status, reason, httpStatus := health.Probe(ctx, m.client, entry.config.URL)
		if ctx.Err() != nil {
			return
		}
		elapsed := time.Since(started)
		m.recordProbe(ctx, id, entry, status, reason, httpStatus, false, &probeGeneration, elapsed)
		m.logger.DebugContext(ctx, "health check completed", "queueDelayMs", lag.Milliseconds(), "durationMs", elapsed.Milliseconds())
	})
}

func (m *healthMonitor) set(id string, check *HealthCheck) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if previous := m.services[id]; previous != nil {
		if check != nil && previous.config == *check {
			return
		}
		previous.cancel()
		delete(m.services, id)
	}
	if check != nil {
		m.startLocked(id, *check, false)
	} else if window := m.maintenance[id]; window != nil {
		window.cancel()
		delete(m.maintenance, id)
	}
}

func (m *healthMonitor) replace(services []Service) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, entry := range m.services {
		entry.cancel()
	}
	clear(m.services)
	for _, window := range m.maintenance {
		window.cancel()
	}
	clear(m.maintenance)
	for _, service := range services {
		if service.HealthCheck != nil {
			m.startLocked(service.ID, *service.HealthCheck, true)
		}
	}
}

// observe serializes against configuration replacement without holding the monitor
// mutex while waiting for SQLite. Public reads acquire the database before that mutex.
func (m *healthMonitor) observe(ctx context.Context, id string, entry *monitoredService, status, reason string, httpStatus int, started bool) {
	m.observeWithProbeGeneration(ctx, id, entry, status, reason, httpStatus, started, nil)
}

func (m *healthMonitor) observeWithProbeGeneration(ctx context.Context, id string, entry *monitoredService, status, reason string, httpStatus int, started bool, probeGeneration *uint64) {
	m.recordProbe(ctx, id, entry, status, reason, httpStatus, started, probeGeneration, 0)
}

func (m *healthMonitor) recordProbe(ctx context.Context, id string, entry *monitoredService, status, reason string, httpStatus int, started bool, probeGeneration *uint64, elapsed time.Duration) {
	m.gate.Lock()
	defer m.gate.Unlock()
	if ctx.Err() != nil {
		return
	}
	m.mu.RLock()
	current := m.services[id] == entry && (probeGeneration == nil || entry.probeGeneration == *probeGeneration)
	previousRecorded := entry.recordedStatus
	m.mu.RUnlock()
	if !current {
		return
	}
	now := time.Now()
	stored := false
	if started || previousRecorded != status {
		var err error
		stored, err = m.storeObservation(ctx, id, entry.config, status, reason, httpStatus, now)
		if err != nil && ctx.Err() == nil {
			m.logger.WarnContext(ctx, "health history update failed")
		}
	}
	m.mu.Lock()
	if m.services[id] != entry || ctx.Err() != nil {
		m.mu.Unlock()
		return
	}
	transition := ""
	if stored {
		entry.recordedStatus = status
	}
	if !started {
		if !entry.checkedAt.IsZero() && now.Sub(entry.checkedAt) > max(2*time.Duration(entry.config.IntervalSeconds)*time.Second, 2*time.Minute) {
			entry.tracker.ResetStreaks()
		}
		if elapsed > 0 {
			entry.pending.Record(now, status == "up", elapsed)
		}
		entry.status, entry.checkedAt, entry.reason, entry.httpStatus = status, now, reason, httpStatus
		transition = entry.tracker.Observe(status)
		if m.maintenance[id] != nil {
			transition = ""
		}
	}
	eventGeneration := entry.notificationGeneration
	m.mu.Unlock()
	if transition != "" && m.notifications.Enabled() {
		var name string
		err := m.database.QueryRowContext(ctx, "SELECT name FROM services WHERE id=?", id).Scan(&name)
		if err != nil {
			if ctx.Err() == nil {
				m.logger.WarnContext(ctx, "health notification could not be queued")
			}
			return
		}
		event := notification.Event{
			Event: transition, ServiceID: &id, ServiceName: &name, OccurredAt: db.Timestamp(now),
			Allow: func() bool { return m.allowNotification(id, entry, eventGeneration) },
		}
		if transition == "down" && reason != "" {
			event.Reason = &reason
		}
		if httpStatus != 0 {
			event.HTTPStatus = &httpStatus
		}
		m.notifications.Enqueue(event)
	}
}

func (m *healthMonitor) storeObservation(ctx context.Context, id string, check HealthCheck, status, reason string, httpStatus int, now time.Time) (bool, error) {
	tx, err := m.database.BeginTx(ctx, nil)
	if err != nil {
		return false, err
	}
	defer tx.Rollback()
	var found bool
	if err := tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM service_health_checks WHERE service_id=? AND url=? AND interval_seconds=?)", id, check.URL, check.IntervalSeconds).Scan(&found); err != nil {
		return false, err
	}
	if found {
		if err := insertHealthEvent(ctx, tx, id, status, reason, httpStatus, now); err != nil {
			return false, err
		}
	}
	if err := tx.Commit(); err != nil {
		return false, err
	}
	return found, nil
}

func (m *healthMonitor) status(id string, check HealthCheck) HealthStatus {
	status, _, _, _ := m.snapshot(id, check)
	return status
}

func (m *healthMonitor) diagnostic(id string, check HealthCheck) HealthDiagnostic {
	status, reason, httpStatus, notificationState := m.snapshot(id, check)
	result := HealthDiagnostic{HealthStatus: status, NotificationState: notificationState}
	if reason != "" {
		result.Reason = &reason
	}
	if httpStatus != 0 {
		result.HTTPStatus = &httpStatus
	}
	return result
}

func (m *healthMonitor) snapshot(id string, check HealthCheck) (HealthStatus, string, int, *string) {
	result := HealthStatus{ServiceID: id, Status: "unknown"}
	var notificationState *string
	if m.notifications.Enabled() {
		unknown := "unknown"
		notificationState = &unknown
	}
	m.mu.RLock()
	defer m.mu.RUnlock()
	entry := m.services[id]
	if entry == nil || entry.config != check || entry.checkedAt.IsZero() {
		return result, "", 0, notificationState
	}
	stamp := db.Timestamp(entry.checkedAt)
	result.CheckedAt = &stamp
	if time.Since(entry.checkedAt) <= max(2*time.Duration(check.IntervalSeconds)*time.Second, 2*time.Minute) {
		result.Status = entry.status
		if notificationState != nil {
			state := entry.tracker.State()
			notificationState = &state
		}
		return result, entry.reason, entry.httpStatus, notificationState
	}
	return result, "", 0, notificationState
}

func (m *healthMonitor) close() {
	m.cancel()
	m.workers.Wait()
	m.scheduler.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	m.flushMetrics(ctx)
	m.client.CloseIdleConnections()
}

func (s *Server) adminServiceHealth(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	result, err := s.serviceDiagnostic(r)
	if err != nil {
		return err
	}
	return jsonResponse(w, http.StatusOK, result)
}

func (s *Server) serviceDiagnostic(r *http.Request) (HealthDiagnostic, error) {
	id := r.PathValue("id")
	s.healthMu.Lock()
	defer s.healthMu.Unlock()
	var url sql.NullString
	var interval sql.NullInt64
	err := s.database.QueryRowContext(r.Context(), `SELECT h.url,h.interval_seconds FROM services s LEFT JOIN service_health_checks h ON h.service_id=s.id WHERE s.id=?`, id).Scan(&url, &interval)
	if err != nil {
		return HealthDiagnostic{}, err
	}
	if !url.Valid && !interval.Valid {
		return HealthDiagnostic{HealthStatus: HealthStatus{ServiceID: id, Status: "disabled"}}, nil
	}
	if !url.Valid || !interval.Valid {
		return HealthDiagnostic{}, errors.New("stored health check configuration is incomplete")
	}
	result := s.health.diagnostic(id, HealthCheck{URL: url.String, IntervalSeconds: int(interval.Int64)})
	s.health.mu.RLock()
	var pending health.Pending
	if entry := s.health.services[id]; entry != nil {
		pending = entry.pending
	}
	s.health.mu.RUnlock()
	result.Hours, err = health.History(r.Context(), s.database, id, time.Now(), pending)
	if err != nil {
		return HealthDiagnostic{}, err
	}
	return result, nil
}

type publicCheck struct {
	id    string
	check HealthCheck
}

// Visible check configuration is read and invalidated under the same
// single-connection transaction as catalog writes. Status remains live.
func (s *Server) visibleChecks(ctx context.Context, tx *sql.Tx) ([]publicCheck, error) {
	if s.publicChecks != nil {
		return s.publicChecks, nil
	}
	rows, err := tx.QueryContext(ctx, "SELECT s.id,h.url,h.interval_seconds FROM service_health_checks h JOIN services s ON s.id=h.service_id WHERE "+repository.VisibleService+" ORDER BY s.position,s.id")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	checks := []publicCheck{}
	for rows.Next() {
		var c publicCheck
		if err := rows.Scan(&c.id, &c.check.URL, &c.check.IntervalSeconds); err != nil {
			return nil, err
		}
		checks = append(checks, c)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	s.publicChecks = checks
	return checks, nil
}

func (s *Server) publicHealth(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	authenticated, err := s.publicSession(r, false)
	if err != nil {
		return err
	}
	var statuses []HealthStatus
	err = s.withTx(r.Context(), func(tx *sql.Tx) error {
		var mode string
		if err := tx.QueryRowContext(r.Context(), "SELECT access_mode FROM app_settings WHERE id=1").Scan(&mode); err != nil {
			return err
		}
		if mode == "private" && !authenticated {
			return auth.ErrUnauthenticated
		}
		checks, err := s.visibleChecks(r.Context(), tx)
		if err != nil {
			return err
		}
		statuses = make([]HealthStatus, 0, len(checks))
		for _, c := range checks {
			statuses = append(statuses, s.health.status(c.id, c.check))
		}
		return nil
	})
	if err != nil {
		return err
	}
	body, err := json.Marshal(statuses)
	if err != nil {
		return err
	}
	body = append(body, '\n')
	tag := fmt.Sprintf("\"%x\"", sha256.Sum256(body))
	w.Header().Set("ETag", tag)
	if r.Header.Get("If-None-Match") == tag {
		w.WriteHeader(http.StatusNotModified)
		return nil
	}
	w.Header().Set("Content-Type", "application/json")
	_, err = w.Write(body)
	return err
}

func (m *healthMonitor) flushLoop() {
	defer m.workers.Done()
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	for {
		select {
		case <-m.ctx.Done():
			return
		case <-ticker.C:
			m.flushMetrics(m.ctx)
		}
	}
}

func (m *healthMonitor) flushMetrics(ctx context.Context) {
	m.gate.Lock()
	defer m.gate.Unlock()
	pending := map[string]health.Pending{}
	m.mu.RLock()
	for id, entry := range m.services {
		if len(entry.pending) > 0 {
			pending[id] = entry.pending
		}
	}
	m.mu.RUnlock()
	if err := health.Flush(ctx, m.database, time.Now(), pending); err != nil {
		if ctx.Err() == nil {
			m.logger.Warn("health metrics flush failed")
		}
		return
	}
	for _, samples := range pending {
		clear(samples)
	}
}
