package api

import (
	"context"
	"crypto/tls"
	"database/sql"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"sync"
	"time"

	"nexa-home/internal/auth"
	"nexa-home/internal/db"
)

const (
	maxConcurrentHealthChecks = 16
	healthCheckTimeout        = 5 * time.Second
)

type monitoredService struct {
	config            HealthCheck
	cancel            context.CancelFunc
	status            string
	recordedStatus    string
	notificationState string
	failureStreak     int
	recoveryStreak    int
	checkedAt         time.Time
	wakeup            chan struct{}
	reconcile         bool
	priorDown         bool
	generation        uint64
	reason            string
	httpStatus        int
}

type maintenanceWindow struct {
	until     time.Time
	priorDown bool
	cancel    context.CancelFunc
}

type healthMonitor struct {
	ctx           context.Context
	cancel        context.CancelFunc
	database      *sql.DB
	gate          *sync.Mutex
	logger        *slog.Logger
	notifications *notificationDispatcher
	transport     *http.Transport
	client        *http.Client
	slots         chan struct{}
	mu            sync.RWMutex
	services      map[string]*monitoredService
	maintenance   map[string]*maintenanceWindow
	workers       sync.WaitGroup
}

func newHealthMonitor(ctx context.Context, database *sql.DB, gate *sync.Mutex, logger *slog.Logger, notifications *notificationDispatcher) (*healthMonitor, error) {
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

	tx, err := database.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	if err := pruneHealthHistory(ctx, tx, time.Now()); err != nil {
		tx.Rollback()
		return nil, err
	}
	if err := tx.Commit(); err != nil {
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

	workerContext, cancel := context.WithCancel(ctx)
	transport := &http.Transport{
		Proxy:                  nil,
		DisableKeepAlives:      true,
		DisableCompression:     true,
		MaxResponseHeaderBytes: 16 << 10,
		ResponseHeaderTimeout:  healthCheckTimeout,
		TLSHandshakeTimeout:    healthCheckTimeout,
	}
	monitor := &healthMonitor{
		ctx: workerContext, cancel: cancel, database: database, gate: gate, logger: logger, notifications: notifications, transport: transport,
		client: &http.Client{
			Transport: transport,
			Timeout:   healthCheckTimeout,
			CheckRedirect: func(*http.Request, []*http.Request) error {
				return http.ErrUseLastResponse
			},
		},
		slots: make(chan struct{}, maxConcurrentHealthChecks), services: make(map[string]*monitoredService), maintenance: make(map[string]*maintenanceWindow),
	}
	notifications.allow = monitor.allowNotification
	// Workers and expired windows cannot run until all saved windows and checks
	// are installed, so a restart cannot briefly send a muted notification.
	gate.Lock()
	for _, window := range saved {
		monitor.scheduleMaintenance(window.id, window.until, window.priorDown)
	}
	for id, check := range checks {
		monitor.set(id, &check)
	}
	gate.Unlock()
	return monitor, nil
}

// ponytail: one worker per enabled service (at most 5000); use a shared timer heap if profiling shows memory pressure.
func (m *healthMonitor) startLocked(id string, check HealthCheck) {
	if m.ctx.Err() != nil {
		return
	}
	ctx, cancel := context.WithCancel(m.ctx)
	entry := &monitoredService{config: check, cancel: cancel, status: "unknown", notificationState: "unknown", wakeup: make(chan struct{}, 1)}
	m.services[id] = entry
	m.workers.Add(1)
	go m.run(ctx, id, entry)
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
		m.startLocked(id, *check)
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
			m.startLocked(service.ID, *service.HealthCheck)
		}
	}
}

func healthFailureReason(err error) string {
	var networkError net.Error
	if errors.Is(err, context.DeadlineExceeded) || (errors.As(err, &networkError) && networkError.Timeout()) {
		return "timeout"
	}
	var dnsError *net.DNSError
	if errors.As(err, &dnsError) {
		return "dns"
	}
	var certificateError *tls.CertificateVerificationError
	if errors.As(err, &certificateError) {
		return "tls"
	}
	return "network"
}

func (entry *monitoredService) notificationTransition(status string, failureThreshold, recoveryThreshold int) string {
	if entry.reconcile {
		if status == "down" {
			entry.recoveryStreak = 0
			entry.failureStreak++
			if entry.failureStreak >= failureThreshold {
				entry.failureStreak = 0
				entry.notificationState, entry.reconcile = "down", false
				return "down"
			}
		} else if status == "up" {
			entry.failureStreak = 0
			if !entry.priorDown {
				entry.notificationState, entry.reconcile = "up", false
				return ""
			}
			entry.recoveryStreak++
			if entry.recoveryStreak >= recoveryThreshold {
				entry.recoveryStreak = 0
				entry.notificationState, entry.reconcile = "up", false
				return "recovered"
			}
		}
		return ""
	}
	if status == "down" {
		entry.recoveryStreak = 0
		if entry.notificationState == "down" {
			return ""
		}
		entry.failureStreak++
		if entry.failureStreak >= failureThreshold {
			entry.failureStreak = 0
			entry.notificationState = "down"
			return "down"
		}
	} else if status == "up" {
		entry.failureStreak = 0
		if entry.notificationState != "down" {
			entry.notificationState = "up"
			return ""
		}
		entry.recoveryStreak++
		if entry.recoveryStreak >= recoveryThreshold {
			entry.recoveryStreak = 0
			entry.notificationState = "up"
			return "recovered"
		}
	}
	return ""
}

// observe serializes against configuration replacement without holding the monitor
// mutex while waiting for SQLite. Public reads acquire the database before that mutex.
func (m *healthMonitor) observe(ctx context.Context, id string, entry *monitoredService, status, reason string, httpStatus int, started bool) {
	m.gate.Lock()
	defer m.gate.Unlock()
	if ctx.Err() != nil {
		return
	}
	m.mu.RLock()
	current := m.services[id] == entry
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
	notification := ""
	if stored {
		entry.recordedStatus = status
	}
	if !started {
		if !entry.checkedAt.IsZero() && now.Sub(entry.checkedAt) > max(2*time.Duration(entry.config.IntervalSeconds)*time.Second, 2*time.Minute) {
			entry.failureStreak, entry.recoveryStreak = 0, 0
		}
		entry.status, entry.checkedAt, entry.reason, entry.httpStatus = status, now, reason, httpStatus
		notification = entry.notificationTransition(status, m.notifications.failureThreshold, m.notifications.recoveryThreshold)
		if m.maintenance[id] != nil {
			notification = ""
		}
	}
	generation := entry.generation
	m.mu.Unlock()
	if notification != "" && m.notifications.url != "" {
		var name string
		err := m.database.QueryRowContext(ctx, "SELECT name FROM services WHERE id=?", id).Scan(&name)
		if err != nil {
			if ctx.Err() == nil {
				m.logger.WarnContext(ctx, "health notification could not be queued")
			}
			return
		}
		event := notificationEvent{Event: notification, ServiceID: &id, ServiceName: &name, OccurredAt: db.Timestamp(now), source: entry, generation: generation}
		if notification == "down" && reason != "" {
			event.Reason = &reason
		}
		if httpStatus != 0 {
			event.HTTPStatus = &httpStatus
		}
		m.notifications.enqueue(event)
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

func (m *healthMonitor) run(ctx context.Context, id string, entry *monitoredService) {
	defer m.workers.Done()
	m.observe(ctx, id, entry, "unknown", "started", 0, true)
	for {
		select {
		case <-ctx.Done():
			return
		case m.slots <- struct{}{}:
		}
		status, reason, httpStatus := "down", "network", 0
		request, err := http.NewRequestWithContext(ctx, http.MethodGet, entry.config.URL, nil)
		if err == nil {
			request.Header.Set("User-Agent", "Nexa-Home-Health-Check")
			response, requestErr := m.client.Do(request)
			if requestErr == nil {
				httpStatus, reason = response.StatusCode, "http"
				if response.StatusCode >= 200 && response.StatusCode < 300 {
					status, reason = "up", ""
				}
				response.Body.Close()
			} else {
				reason = healthFailureReason(requestErr)
			}
		} else {
			reason = healthFailureReason(err)
		}
		<-m.slots
		if ctx.Err() != nil {
			return
		}
		m.observe(ctx, id, entry, status, reason, httpStatus, false)

		timer := time.NewTimer(time.Duration(entry.config.IntervalSeconds) * time.Second)
		select {
		case <-ctx.Done():
			timer.Stop()
			return
		case <-timer.C:
		case <-entry.wakeup:
			timer.Stop()
		}
	}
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
	if m.notifications.url != "" {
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
			state := entry.notificationState
			notificationState = &state
		}
		return result, entry.reason, entry.httpStatus, notificationState
	}
	return result, "", 0, notificationState
}

func (m *healthMonitor) close() {
	m.cancel()
	m.workers.Wait()
	m.transport.CloseIdleConnections()
}

func (s *Server) adminServiceHealth(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	id := r.PathValue("id")
	var url sql.NullString
	var interval sql.NullInt64
	err := s.database.QueryRowContext(r.Context(), `SELECT h.url,h.interval_seconds FROM services s LEFT JOIN service_health_checks h ON h.service_id=s.id WHERE s.id=?`, id).Scan(&url, &interval)
	if err != nil {
		return err
	}
	if !url.Valid && !interval.Valid {
		return jsonResponse(w, http.StatusOK, HealthDiagnostic{HealthStatus: HealthStatus{ServiceID: id, Status: "disabled"}})
	}
	if !url.Valid || !interval.Valid {
		return errors.New("stored health check configuration is incomplete")
	}
	return jsonResponse(w, http.StatusOK, s.health.diagnostic(id, HealthCheck{URL: url.String, IntervalSeconds: int(interval.Int64)}))
}

func (s *Server) publicHealth(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	authenticated, err := s.publicSession(r, false)
	if err != nil {
		return err
	}
	statuses := make([]HealthStatus, 0)
	err = s.withTx(r.Context(), func(tx *sql.Tx) error {
		settings, err := readSettings(r.Context(), tx)
		if err != nil {
			return err
		}
		if settings.AccessMode == "private" && !authenticated {
			return auth.ErrUnauthenticated
		}
		rows, err := tx.QueryContext(r.Context(), `SELECT s.id,h.url,h.interval_seconds FROM service_health_checks h JOIN services s ON s.id=h.service_id LEFT JOIN categories c ON c.id=s.category_id WHERE s.is_visible=1 AND (s.category_id IS NULL OR c.is_visible=1) ORDER BY s.position,s.id`)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var id string
			var check HealthCheck
			if err := rows.Scan(&id, &check.URL, &check.IntervalSeconds); err != nil {
				return err
			}
			statuses = append(statuses, s.health.status(id, check))
		}
		return rows.Err()
	})
	if err != nil {
		return err
	}
	return jsonResponse(w, http.StatusOK, statuses)
}
