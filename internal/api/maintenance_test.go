package api

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"

	"nexa-home/internal/config"
	"nexa-home/internal/notification"
)

func maintenanceReceiver(t *testing.T) (*httptest.Server, chan notification.Event) {
	t.Helper()
	events := make(chan notification.Event, 20)
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var event notification.Event
		if json.NewDecoder(r.Body).Decode(&event) == nil {
			events <- event
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	t.Cleanup(receiver.Close)
	return receiver, events
}

func maintenancePath(id string) string { return "/api/v1/admin/services/" + id + "/maintenance" }
func maintenanceUntil(d time.Duration) map[string]string {
	return map[string]string{"until": time.Now().Add(d).UTC().Format(time.RFC3339Nano)}
}

func TestMaintenanceValidationAndPrivacy(t *testing.T) {
	h := adminHarness(t)
	service := h.service(serviceInput("Unmonitored"))
	path := maintenancePath(service.ID)
	h.request("GET", path, nil, 200)
	h.request("PUT", path, maintenanceUntil(time.Hour), 409)
	h.request("PUT", path, maintenanceUntil(-time.Hour), 400)
	h.request("PUT", path, maintenanceUntil(31*24*time.Hour), 400)
	h.request("PUT", path, map[string]string{"until": "not-a-date"}, 400)
	h.request("PUT", path, map[string]string{"until": time.Now().Add(time.Hour).Format(time.RFC3339), "extra": "x"}, 400)
	h.request("GET", path+"?extra=1", nil, 400)
	h.request("GET", maintenancePath(uuid.NewString()), nil, 404)
	h.request("DELETE", path, nil, 204)
	h.cookie, h.csrf = nil, ""
	h.request("GET", path, nil, 401)
	h.request("PUT", path, maintenanceUntil(time.Hour), 401)
	h.request("DELETE", path, nil, 401)
}

func TestMaintenanceContinuesChecksAndReconcilesOnExpiry(t *testing.T) {
	receiver, events := maintenanceReceiver(t)
	var status atomic.Int32
	status.Store(http.StatusNoContent)
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(int(status.Load())) }))
	t.Cleanup(target.Close)
	h := configuredNotificationHarness(t, receiver.URL)
	input := serviceInput("Private monitored service")
	input.IsVisible = false
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
	path := maintenancePath(service.ID)
	result := readResponse[maintenanceResponse](t, h.request("PUT", path, maintenanceUntil(800*time.Millisecond), 200))
	if result.Until == nil {
		t.Fatal("missing saved deadline")
	}
	h.server.health.mu.RLock()
	entry := h.server.health.services[service.ID]
	h.server.health.mu.RUnlock()
	status.Store(http.StatusServiceUnavailable)
	h.server.health.observe(context.Background(), service.ID, entry, "down", "http", 503, false)
	if got := waitDiagnostic(t, h, service.ID, "down"); got.Status != "down" {
		t.Fatal("maintenance masked actual status")
	}
	select {
	case <-events:
		t.Fatal("outage notification sent during maintenance")
	case <-time.After(150 * time.Millisecond):
	}
	event := receiveNotification(t, events)
	if event.Event != "down" || event.ServiceID == nil || *event.ServiceID != service.ID {
		t.Fatal("expiry did not recheck and report the ongoing outage")
	}
	if result := readResponse[maintenanceResponse](t, h.request("GET", path, nil, 200)); result.Until != nil {
		t.Fatal("expired maintenance was not removed")
	}
	for _, public := range []string{"/api/v1/public/bootstrap", "/api/v1/public/health"} {
		body := h.request("GET", public, nil, 200).Body.String()
		if strings.Contains(body, "maintenance") || strings.Contains(body, *result.Until) {
			t.Fatal("public API exposed maintenance")
		}
	}
}

func TestMaintenancePersistsRestartAndCancellationRechecks(t *testing.T) {
	receiver, events := maintenanceReceiver(t)
	var status atomic.Int32
	status.Store(http.StatusNoContent)
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(int(status.Load())) }))
	t.Cleanup(target.Close)
	h := configuredNotificationHarness(t, receiver.URL)
	input := serviceInput("NAS")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
	path := maintenancePath(service.ID)
	result := readResponse[maintenanceResponse](t, h.request("PUT", path, maintenanceUntil(time.Hour), 200))
	if result.Until == nil {
		t.Fatal("missing deadline")
	}
	backup := h.request("GET", "/api/v1/admin/backup/export?includeAssets=true", nil, 200).Body.String()
	if strings.Contains(backup, *result.Until) || strings.Contains(backup, "maintenance") {
		t.Fatal("temporary maintenance appeared in portable backup")
	}
	status.Store(http.StatusServiceUnavailable)
	if err := h.server.Close(); err != nil {
		t.Fatal(err)
	}
	restarted, _, err := New(context.Background(), h.server.config, h.database, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { restarted.Close() })
	h.server = restarted
	waitDiagnostic(t, h, service.ID, "down")
	if current := readResponse[maintenanceResponse](t, h.request("GET", path, nil, 200)); current.Until == nil || *current.Until != *result.Until {
		t.Fatal("restart lost the maintenance window")
	}
	select {
	case <-events:
		t.Fatal("restart sent notification during maintenance")
	default:
	}
	h.request("DELETE", path, nil, 204)
	if event := receiveNotification(t, events); event.Event != "down" {
		t.Fatal("ending maintenance did not check and report the current outage")
	}
}

func TestMaintenanceReconcilesRecoveryAndRejectsStaleQueuedEvents(t *testing.T) {
	receiver, events := maintenanceReceiver(t)
	var status atomic.Int32
	status.Store(http.StatusNoContent)
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(int(status.Load())) }))
	t.Cleanup(target.Close)
	h := configuredNotificationHarness(t, receiver.URL)
	input := serviceInput("NAS")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
	h.server.health.mu.RLock()
	entry := h.server.health.services[service.ID]
	staleGeneration := entry.notificationGeneration
	h.server.health.mu.RUnlock()
	status.Store(http.StatusServiceUnavailable)
	h.server.health.observe(context.Background(), service.ID, entry, "down", "http", 503, false)
	if event := receiveNotification(t, events); event.Event != "down" {
		t.Fatal("missing initial outage")
	}
	path := maintenancePath(service.ID)
	h.request("PUT", path, maintenanceUntil(time.Hour), 200)
	if h.server.health.allowNotification(service.ID, entry, staleGeneration) {
		t.Fatal("maintenance allowed a queued stale event")
	}
	status.Store(http.StatusNoContent)
	h.server.health.observe(context.Background(), service.ID, entry, "up", "", 204, false)
	select {
	case <-events:
		t.Fatal("recovery escaped maintenance")
	default:
	}
	h.request("DELETE", path, nil, 204)
	if h.server.health.allowNotification(service.ID, entry, staleGeneration) {
		t.Fatal("old queued event became valid after maintenance")
	}
	if event := receiveNotification(t, events); event.Event != "recovered" {
		t.Fatal("maintenance did not reconcile the previously announced outage")
	}
}

func TestMaintenanceReconciliationHonorsThresholds(t *testing.T) {
	dispatcher, err := notification.New(context.Background(), config.Config{NotificationFailureThreshold: 2, NotificationRecoveryThreshold: 3})
	if err != nil {
		t.Fatal(err)
	}
	defer dispatcher.Close()
	entry := dispatcher.NewTracker()
	entry.Reconcile(true)
	for _, step := range []struct{ status, event, state string }{
		{"up", "", "unknown"},
		{"down", "", "unknown"},
		{"up", "", "unknown"},
		{"up", "", "unknown"},
		{"up", "recovered", "up"},
	} {
		if event := entry.Observe(step.status); event != step.event || entry.State() != step.state {
			t.Fatalf("status %s: event %s, state %s", step.status, event, entry.State())
		}
	}
	entry.Reconcile(false)
	if entry.Observe("down") != "" || entry.Observe("down") != "down" {
		t.Fatal("outage reconciliation did not honor the failure threshold")
	}
}

func TestDisablingMonitoringAndRestoringClearMaintenance(t *testing.T) {
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(204) }))
	t.Cleanup(target.Close)
	h := adminHarness(t)
	input := serviceInput("NAS")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	path := maintenancePath(service.ID)
	h.request("PUT", path, maintenanceUntil(time.Hour), 200)
	backup := h.export()
	h.restore(h.stage(backup), 200)
	if current := readResponse[maintenanceResponse](t, h.request("GET", path, nil, 200)); current.Until != nil {
		t.Fatal("restoring portable configuration retained maintenance")
	}
	h.server.health.mu.RLock()
	_, retainedAfterRestore := h.server.health.maintenance[service.ID]
	h.server.health.mu.RUnlock()
	if retainedAfterRestore {
		t.Fatal("restore retained an in-memory window")
	}
	h.request("PUT", path, maintenanceUntil(time.Hour), 200)
	without := serviceMap(t, inputFromService(service))
	without["healthCheck"] = nil
	h.request("PUT", "/api/v1/admin/services/"+service.ID, without, 200)
	if current := readResponse[maintenanceResponse](t, h.request("GET", path, nil, 200)); current.Until != nil {
		t.Fatal("disabling monitoring retained maintenance")
	}
	h.server.health.mu.RLock()
	_, retained := h.server.health.maintenance[service.ID]
	h.server.health.mu.RUnlock()
	if retained {
		t.Fatal("disabling monitoring retained an in-memory window")
	}
}

func TestMaintenanceExpiresWhileServerStopped(t *testing.T) {
	receiver, events := maintenanceReceiver(t)
	var status atomic.Int32
	status.Store(http.StatusNoContent)
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(int(status.Load())) }))
	t.Cleanup(target.Close)
	h := configuredNotificationHarness(t, receiver.URL)
	input := serviceInput("NAS")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
	path := maintenancePath(service.ID)
	h.request("PUT", path, maintenanceUntil(400*time.Millisecond), 200)
	if err := h.server.Close(); err != nil {
		t.Fatal(err)
	}
	status.Store(http.StatusServiceUnavailable)
	time.Sleep(500 * time.Millisecond)
	restarted, _, err := New(context.Background(), h.server.config, h.database, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { restarted.Close() })
	h.server = restarted
	if event := receiveNotification(t, events); event.Event != "down" || event.ServiceID == nil || *event.ServiceID != service.ID {
		t.Fatal("restart did not reconcile maintenance that expired while stopped")
	}
	if current := readResponse[maintenanceResponse](t, h.request("GET", path, nil, 200)); current.Until != nil {
		t.Fatal("restart retained an expired window")
	}
}

func TestMaintenanceSurvivesOrdinaryServiceEditAndRequiresCSRF(t *testing.T) {
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(204) }))
	t.Cleanup(target.Close)
	h := adminHarness(t)
	input := serviceInput("NAS")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	path := maintenancePath(service.ID)
	saved := readResponse[maintenanceResponse](t, h.request("PUT", path, maintenanceUntil(time.Hour), 200))
	input.Name = "Renamed NAS"
	h.request("PUT", "/api/v1/admin/services/"+service.ID, input, 200)
	current := readResponse[maintenanceResponse](t, h.request("GET", path, nil, 200))
	if saved.Until == nil || current.Until == nil || *saved.Until != *current.Until {
		t.Fatal("ordinary edit erased maintenance")
	}
	for _, method := range []string{"PUT", "DELETE"} {
		r := httptest.NewRequest(method, origin+path, nil)
		r.AddCookie(h.cookie)
		r.Header.Set("Origin", origin)
		w := httptest.NewRecorder()
		h.server.ServeHTTP(w, r)
		if w.Code != 403 {
			t.Fatalf("%s accepted missing CSRF: %d", method, w.Code)
		}
	}
}

func TestMaintenancePreservesPriorOutageAcrossRestart(t *testing.T) {
	receiver, events := maintenanceReceiver(t)
	var status atomic.Int32
	status.Store(http.StatusNoContent)
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(int(status.Load())) }))
	t.Cleanup(target.Close)
	h := configuredNotificationHarness(t, receiver.URL)
	input := serviceInput("NAS")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
	h.server.health.mu.RLock()
	entry := h.server.health.services[service.ID]
	h.server.health.mu.RUnlock()
	h.server.health.observe(context.Background(), service.ID, entry, "down", "http", 503, false)
	if event := receiveNotification(t, events); event.Event != "down" {
		t.Fatal("missing outage")
	}
	path := maintenancePath(service.ID)
	h.request("PUT", path, maintenanceUntil(time.Hour), 200)
	if err := h.server.Close(); err != nil {
		t.Fatal(err)
	}
	restarted, _, err := New(context.Background(), h.server.config, h.database, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { restarted.Close() })
	h.server = restarted
	waitDiagnostic(t, h, service.ID, "up")
	select {
	case <-events:
		t.Fatal("recovery escaped maintenance after restart")
	default:
	}
	h.request("DELETE", path, nil, 204)
	if event := receiveNotification(t, events); event.Event != "recovered" {
		t.Fatal("prior outage was not reconciled after restart")
	}
}

func TestMaintenanceDiscardsProbeStartedBeforePauseEnded(t *testing.T) {
	var probes atomic.Int32
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		probes.Add(1)
		w.WriteHeader(http.StatusNoContent)
	}))
	t.Cleanup(target.Close)
	h := adminHarness(t)
	input := serviceInput("NAS")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
	path := maintenancePath(service.ID)
	h.request("PUT", path, maintenanceUntil(time.Hour), 200)
	h.server.health.mu.RLock()
	entry := h.server.health.services[service.ID]
	oldProbeGeneration, oldCheckedAt := entry.probeGeneration, entry.checkedAt
	h.server.health.mu.RUnlock()
	h.request("DELETE", path, nil, 204)
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		h.server.health.mu.RLock()
		checked := entry.checkedAt.After(oldCheckedAt)
		h.server.health.mu.RUnlock()
		if checked && probes.Load() >= 2 {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	h.server.health.mu.RLock()
	checked := entry.checkedAt.After(oldCheckedAt)
	h.server.health.mu.RUnlock()
	if !checked {
		t.Fatal("ending the pause did not trigger a fresh check")
	}
	h.server.health.observeWithProbeGeneration(context.Background(), service.ID, entry, "down", "http", 503, false, &oldProbeGeneration)
	if diagnostic := waitDiagnostic(t, h, service.ID, "up"); diagnostic.Status != "up" {
		t.Fatal("a probe from before the pause ended overwrote the fresh status")
	}
}

func TestMaintenanceKeepsInFlightProbeWhenPauseStartsOrExtends(t *testing.T) {
	for _, test := range []struct {
		name   string
		extend bool
	}{
		{name: "start"},
		{name: "extend", extend: true},
	} {
		t.Run(test.name, func(t *testing.T) {
			receiver, events := maintenanceReceiver(t)
			started := make(chan struct{})
			release := make(chan struct{})
			var calls atomic.Int32
			var signalStarted, releaseProbe sync.Once
			target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if calls.Add(1) == 1 {
					w.WriteHeader(http.StatusNoContent)
					return
				}
				signalStarted.Do(func() { close(started) })
				select {
				case <-release:
					w.WriteHeader(http.StatusServiceUnavailable)
				case <-r.Context().Done():
				}
			}))
			t.Cleanup(target.Close)
			h := configuredNotificationHarness(t, receiver.URL)
			t.Cleanup(func() { releaseProbe.Do(func() { close(release) }) })
			input := serviceInput("Monitored service")
			input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
			service := h.service(input)
			waitDiagnostic(t, h, service.ID, "up")
			path := maintenancePath(service.ID)
			if test.extend {
				h.request("PUT", path, maintenanceUntil(time.Hour), 200)
			}

			h.server.health.mu.RLock()
			entry := h.server.health.services[service.ID]
			h.server.health.mu.RUnlock()
			entry.wakeup()
			select {
			case <-started:
			case <-time.After(5 * time.Second):
				t.Fatal("health probe did not start")
			}
			h.request("PUT", path, maintenanceUntil(2*time.Hour), 200)
			releaseProbe.Do(func() { close(release) })
			if result := waitDiagnostic(t, h, service.ID, "down"); result.Status != "down" {
				t.Fatal("in-flight probe did not update the health status")
			}
			var recorded int
			if err := h.database.QueryRow("SELECT COUNT(*) FROM service_health_events WHERE service_id=? AND status='down'", service.ID).Scan(&recorded); err != nil || recorded != 1 {
				t.Fatalf("in-flight probe did not record health history: count=%d err=%v", recorded, err)
			}
			select {
			case event := <-events:
				t.Fatalf("notification escaped maintenance: %s", event.Event)
			case <-time.After(200 * time.Millisecond):
			}
		})
	}
}

func TestMaintenanceEndRejectsInFlightProbeAndRechecks(t *testing.T) {
	receiver, events := maintenanceReceiver(t)
	started := make(chan struct{})
	release := make(chan struct{})
	rechecked := make(chan struct{})
	var calls atomic.Int32
	var releaseProbe, signalRecheck sync.Once
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch calls.Add(1) {
		case 1:
			w.WriteHeader(http.StatusNoContent)
		case 2:
			close(started)
			select {
			case <-release:
				w.WriteHeader(http.StatusServiceUnavailable)
			case <-r.Context().Done():
			}
		default:
			signalRecheck.Do(func() { close(rechecked) })
			w.WriteHeader(http.StatusNoContent)
		}
	}))
	t.Cleanup(target.Close)
	h := configuredNotificationHarness(t, receiver.URL)
	t.Cleanup(func() { releaseProbe.Do(func() { close(release) }) })
	input := serviceInput("Monitored service")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
	path := maintenancePath(service.ID)
	h.request("PUT", path, maintenanceUntil(time.Hour), 200)
	h.server.health.mu.RLock()
	entry := h.server.health.services[service.ID]
	oldCheckedAt := entry.checkedAt
	h.server.health.mu.RUnlock()
	entry.wakeup()
	select {
	case <-started:
	case <-time.After(5 * time.Second):
		t.Fatal("health probe did not start")
	}
	h.request("DELETE", path, nil, 204)
	releaseProbe.Do(func() { close(release) })
	select {
	case <-rechecked:
	case <-time.After(5 * time.Second):
		t.Fatal("ending maintenance did not trigger a fresh check")
	}
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		h.server.health.mu.RLock()
		checked := entry.checkedAt.After(oldCheckedAt)
		h.server.health.mu.RUnlock()
		if checked {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	h.server.health.mu.RLock()
	checked, status := entry.checkedAt.After(oldCheckedAt), entry.status
	h.server.health.mu.RUnlock()
	if !checked || status != "up" {
		t.Fatalf("fresh probe not applied: checked=%v status=%s", checked, status)
	}
	var recorded int
	if err := h.database.QueryRow("SELECT COUNT(*) FROM service_health_events WHERE service_id=? AND status='down'", service.ID).Scan(&recorded); err != nil || recorded != 0 {
		t.Fatalf("stale probe changed health history: count=%d err=%v", recorded, err)
	}
	select {
	case event := <-events:
		t.Fatalf("stale probe produced a notification: %s", event.Event)
	case <-time.After(200 * time.Millisecond):
	}
}
