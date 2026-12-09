package api

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"nexa-home/internal/db"

	"github.com/google/uuid"
)

func getHistory(t *testing.T, h *harness, id string) []healthEvent {
	t.Helper()
	return readResponse[[]healthEvent](t, h.request("GET", "/api/v1/admin/services/"+id+"/health/history", nil, 200))
}

func TestHealthHistoryTransitionsAndPrivacy(t *testing.T) {
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) }))
	defer target.Close()
	h := adminHarness(t)
	input := serviceInput("Hidden monitored service")
	input.IsVisible = false
	input.HealthCheck = &HealthCheck{URL: target.URL + "/private-target", IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
	h.server.health.mu.RLock()
	entry := h.server.health.services[service.ID]
	h.server.health.mu.RUnlock()
	h.server.health.observe(context.Background(), service.ID, entry, "down", "http", 503, false)
	h.server.health.observe(context.Background(), service.ID, entry, "down", "http", 503, false)
	h.server.health.observe(context.Background(), service.ID, entry, "up", "", 204, false)
	events := getHistory(t, h, service.ID)
	if len(events) != 4 || events[0].Status != "up" || events[1].Status != "down" || events[1].Reason == nil || *events[1].Reason != "http" || events[1].HTTPStatus == nil || *events[1].HTTPStatus != 503 || events[2].Status != "up" || events[3].Reason == nil || *events[3].Reason != "started" {
		t.Fatal("unexpected transition history")
	}
	response := h.request("GET", "/api/v1/admin/services/"+service.ID+"/health/history", nil, 200)
	if strings.Contains(response.Body.String(), target.URL) || strings.Contains(response.Body.String(), "private-target") || strings.Contains(h.logs.String(), "private-target") {
		t.Fatal("history exposed a health endpoint")
	}
	public := h.request("GET", "/api/v1/public/health", nil, 200)
	if strings.Contains(public.Body.String(), service.ID) || strings.Contains(public.Body.String(), "started") {
		t.Fatal("history exposed hidden monitoring publicly")
	}
	without := serviceMap(t, inputFromService(service))
	without["healthCheck"] = nil
	h.request("PUT", "/api/v1/admin/services/"+service.ID, without, 200)
	events = getHistory(t, h, service.ID)
	if events[0].Status != "unknown" || events[0].Reason == nil || *events[0].Reason != "disabled" {
		t.Fatal("monitor disablement did not mark an unknown boundary")
	}
	if strings.Contains(h.request("GET", "/api/v1/admin/backup/export", nil, 200).Body.String(), "occurredAt") {
		t.Fatal("portable configuration unexpectedly included operational history")
	}
	h.request("GET", "/api/v1/admin/services/"+uuid.NewString()+"/health/history", nil, 404)
	h.request("GET", "/api/v1/admin/services/"+service.ID+"/health/history?extra=1", nil, 400)
	h.cookie, h.csrf = nil, ""
	h.request("GET", "/api/v1/admin/services/"+service.ID+"/health/history", nil, 401)
}

func TestHealthHistoryRetentionAndResponseBounds(t *testing.T) {
	h := adminHarness(t)
	service := h.service(serviceInput("History"))
	now := time.Now()
	tx, err := h.database.BeginTx(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback()
	if _, err := tx.Exec("INSERT INTO service_health_events(service_id,status,occurred_at) VALUES(?,?,?)", service.ID, "up", db.Timestamp(now.Add(-8*24*time.Hour))); err != nil {
		t.Fatal(err)
	}
	for range maxHealthEvents + 25 {
		if _, err := tx.Exec("INSERT INTO service_health_events(service_id,status,occurred_at) VALUES(?,?,?)", service.ID, "up", db.Timestamp(now)); err != nil {
			t.Fatal(err)
		}
	}
	if err := insertHealthEvent(context.Background(), tx, service.ID, "down", "timeout", 0, now); err != nil {
		t.Fatal(err)
	}
	if err := tx.Commit(); err != nil {
		t.Fatal(err)
	}
	var count, old int
	if err := h.database.QueryRow("SELECT COUNT(*),SUM(occurred_at<?) FROM service_health_events", db.Timestamp(now.Add(-healthHistoryRetention))).Scan(&count, &old); err != nil || count > maxHealthEvents || old != 0 {
		t.Fatalf("history retention failed: count=%d old=%d err=%v", count, old, err)
	}
	events := getHistory(t, h, service.ID)
	if len(events) != maxHealthHistoryItems || events[0].Status != "down" {
		t.Fatal("history response was not bounded or newest-first")
	}
	if _, err := h.database.Exec("INSERT INTO service_health_events(service_id,status,occurred_at) VALUES(?,?,?)", service.ID, "down", db.Timestamp(now.Add(-8*24*time.Hour))); err != nil {
		t.Fatal(err)
	}
	events = getHistory(t, h, service.ID)
	if events[0].Status != "down" || events[0].Reason == nil || *events[0].Reason != "timeout" {
		t.Fatal("expired history was returned before maintenance")
	}
}

func TestHealthHistoryRetriesStorageFailureWithoutBreakingStatus(t *testing.T) {
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) }))
	defer target.Close()
	h := adminHarness(t)
	input := serviceInput("Monitored")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
	if _, err := h.database.Exec(`CREATE TRIGGER reject_history BEFORE INSERT ON service_health_events BEGIN SELECT RAISE(ABORT,'synthetic failure'); END`); err != nil {
		t.Fatal(err)
	}
	h.server.health.mu.RLock()
	entry := h.server.health.services[service.ID]
	h.server.health.mu.RUnlock()
	h.server.health.observe(context.Background(), service.ID, entry, "down", "network", 0, false)
	if h.server.health.status(service.ID, *service.HealthCheck).Status != "down" {
		t.Fatal("history storage failure suppressed the latest health status")
	}
	if _, err := h.database.Exec("DROP TRIGGER reject_history"); err != nil {
		t.Fatal(err)
	}
	h.server.health.observe(context.Background(), service.ID, entry, "down", "network", 0, false)
	events := getHistory(t, h, service.ID)
	if len(events) != 3 || events[0].Status != "down" || !strings.Contains(h.logs.String(), "health history update failed") || strings.Contains(h.logs.String(), target.URL) {
		t.Fatal("history did not retry safely after a storage error")
	}
}

func TestHealthHistoryDoesNotDeadlockWithPublicReads(t *testing.T) {
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) }))
	defer target.Close()
	h := adminHarness(t)
	input := serviceInput("Concurrent")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
	h.server.health.mu.RLock()
	entry := h.server.health.services[service.ID]
	h.server.health.mu.RUnlock()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	done := make(chan bool, 3)
	go func() {
		for i := range 40 {
			status, reason, code := "up", "", 200
			if i%2 == 0 {
				status, reason, code = "down", "http", 503
			}
			h.server.health.observe(ctx, service.ID, entry, status, reason, code, false)
		}
		done <- true
	}()
	go func() {
		for range 40 {
			response := httptest.NewRecorder()
			h.server.ServeHTTP(response, httptest.NewRequest("GET", origin+"/api/v1/public/health", nil).WithContext(ctx))
			if response.Code != 200 {
				done <- false
				return
			}
		}
		done <- true
	}()
	go func() {
		for range 40 {
			response := httptest.NewRecorder()
			request := httptest.NewRequest("GET", origin+"/api/v1/admin/health", nil).WithContext(ctx)
			request.AddCookie(h.cookie)
			h.server.ServeHTTP(response, request)
			if response.Code != 200 {
				done <- false
				return
			}
		}
		done <- true
	}()
	for range 3 {
		select {
		case ok := <-done:
			if !ok {
				t.Fatal("concurrent health read failed")
			}
		case <-ctx.Done():
			t.Fatal("health history and reads did not complete")
		}
	}
}

func TestHealthHistoryResetsOnRestoreAndSurvivesRestart(t *testing.T) {
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) }))
	defer target.Close()
	h := adminHarness(t)
	input := serviceInput("Monitored")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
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
	events := getHistory(t, h, service.ID)
	if len(events) != 4 || events[1].Reason == nil || *events[1].Reason != "started" {
		t.Fatal("restart did not preserve history and mark the monitoring boundary")
	}
	backup := h.export()
	h.restore(h.stage(backup), 200)
	waitDiagnostic(t, h, service.ID, "up")
	events = getHistory(t, h, service.ID)
	if len(events) != 2 || events[1].Reason == nil || *events[1].Reason != "started" {
		t.Fatal("restore retained history belonging to replaced services")
	}
}
