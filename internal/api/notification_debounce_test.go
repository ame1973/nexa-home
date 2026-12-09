package api

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestNotificationDebounceTransitions(t *testing.T) {
	initial := &monitoredService{notificationState: "unknown"}
	if initial.notificationTransition("down", 2, 3) != "" || initial.notificationState != "unknown" || initial.notificationTransition("down", 2, 3) != "down" {
		t.Fatal("initial failures did not require confirmation")
	}
	entry := &monitoredService{notificationState: "unknown"}
	for _, step := range []struct{ status, event, state string }{
		{"up", "", "up"},
		{"down", "", "up"},
		{"up", "", "up"},
		{"down", "", "up"},
		{"down", "down", "down"},
		{"down", "", "down"},
		{"up", "", "down"},
		{"up", "", "down"},
		{"down", "", "down"},
		{"up", "", "down"},
		{"up", "", "down"},
		{"up", "recovered", "up"},
		{"up", "", "up"},
	} {
		if event := entry.notificationTransition(step.status, 2, 3); event != step.event || entry.notificationState != step.state {
			t.Fatalf("status %s: event=%s state=%s", step.status, event, entry.notificationState)
		}
	}
}

func TestNotificationDebounceWithHealthAndRestart(t *testing.T) {
	events := make(chan notificationEvent, 10)
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var event notificationEvent
		if json.NewDecoder(r.Body).Decode(&event) == nil {
			events <- event
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	defer receiver.Close()
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) }))
	defer target.Close()
	h := configuredNotificationHarnessWithThresholds(t, receiver.URL, 2, 3)
	input := serviceInput("Debounced service")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
	h.server.health.mu.RLock()
	entry := h.server.health.services[service.ID]
	h.server.health.mu.RUnlock()
	observe := func(status string) {
		reason, code := "", 204
		if status == "down" {
			reason, code = "http", 503
		}
		h.server.health.observe(context.Background(), service.ID, entry, status, reason, code, false)
	}
	diagnostic := func() HealthDiagnostic {
		return readResponse[HealthDiagnostic](t, h.request("GET", "/api/v1/admin/services/"+service.ID+"/health", nil, 200))
	}
	state := readResponse[notificationStatus](t, h.request("GET", "/api/v1/admin/notifications", nil, 200))
	if state.FailureThreshold != 2 || state.RecoveryThreshold != 3 {
		t.Fatal("configured thresholds were not reported")
	}
	observe("down")
	first := diagnostic()
	if first.Status != "down" || first.NotificationState == nil || *first.NotificationState != "up" || h.server.notifications.snapshot().Pending != 0 {
		t.Fatal("first failure incorrectly confirmed an outage")
	}
	observe("up")
	observe("down")
	observe("down")
	if event := receiveNotification(t, events); event.Event != "down" {
		t.Fatal("consecutive failures did not notify")
	}
	observe("up")
	if current := diagnostic(); current.Status != "up" || current.NotificationState == nil || *current.NotificationState != "down" {
		t.Fatal("unconfirmed recovery was reported as confirmed")
	}
	observe("up")
	observe("down")
	observe("up")
	observe("up")
	observe("up")
	if event := receiveNotification(t, events); event.Event != "recovered" {
		t.Fatal("consecutive recoveries did not notify")
	}

	observe("down")
	h.server.health.mu.Lock()
	entry.checkedAt = time.Now().Add(-3 * time.Minute)
	h.server.health.mu.Unlock()
	if stale := diagnostic(); stale.Status != "unknown" || stale.NotificationState == nil || *stale.NotificationState != "unknown" {
		t.Fatal("stale confirmation was not marked unknown")
	}
	observe("down")
	if current := diagnostic(); current.NotificationState == nil || *current.NotificationState != "up" {
		t.Fatal("a stale gap did not reset the failure streak")
	}
	observe("down")
	if event := receiveNotification(t, events); event.Event != "down" {
		t.Fatal("fresh consecutive failures did not notify")
	}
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
	if current := diagnostic(); current.NotificationState == nil || *current.NotificationState != "up" {
		t.Fatal("restart did not reset notification confirmation state")
	}
}
