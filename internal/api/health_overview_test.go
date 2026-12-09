package api

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"nexa-home/internal/db"
)

func TestHealthOverviewPrivacyBoundsAndStaleStatus(t *testing.T) {
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/ok" {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		w.WriteHeader(http.StatusServiceUnavailable)
		_, _ = w.Write([]byte("private-response-body"))
	}))
	defer target.Close()
	h := adminHarness(t)
	category := h.category("Hidden category", false)
	hiddenInput := serviceInput("Hidden monitored service")
	hiddenInput.CategoryID = &category.ID
	hiddenInput.HealthCheck = &HealthCheck{URL: target.URL + "/private-health-target", IntervalSeconds: 30}
	hidden := h.service(hiddenInput)
	visibleInput := serviceInput("Visible monitored service")
	visibleInput.HealthCheck = &HealthCheck{URL: target.URL + "/ok", IntervalSeconds: 30}
	visible := h.service(visibleInput)
	disabled := h.service(serviceInput("Unmonitored service"))
	waitDiagnostic(t, h, hidden.ID, "down")
	waitDiagnostic(t, h, visible.ID, "up")

	response := h.request("GET", "/api/v1/admin/health", nil, 200)
	result := readResponse[healthOverview](t, response)
	byID := make(map[string]healthOverviewService)
	for _, item := range result.Services {
		byID[item.ServiceID] = item
	}
	if len(byID) != 3 || byID[hidden.ID].IsVisible || byID[hidden.ID].Status != "down" || byID[hidden.ID].Reason == nil || *byID[hidden.ID].Reason != "http" {
		t.Fatal("hidden category service missing or incorrectly reported")
	}
	if !byID[visible.ID].IsVisible || byID[visible.ID].Status != "up" || byID[disabled.ID].Status != "disabled" {
		t.Fatal("visible or disabled service incorrectly reported")
	}
	if len(result.Events) < 4 {
		t.Fatal("recent events were not included")
	}
	for _, secret := range []string{target.URL, "private-health-target", "private-response-body"} {
		if strings.Contains(response.Body.String(), secret) || strings.Contains(h.logs.String(), secret) {
			t.Fatal("overview exposed a target or response body")
		}
	}

	h.server.health.mu.Lock()
	h.server.health.services[hidden.ID].checkedAt = time.Now().Add(-3 * time.Minute)
	h.server.health.mu.Unlock()
	result = readResponse[healthOverview](t, h.request("GET", "/api/v1/admin/health", nil, 200))
	for _, item := range result.Services {
		if item.ServiceID == hidden.ID && (item.Status != "unknown" || item.CheckedAt == nil || item.Reason != nil || item.HTTPStatus != nil) {
			t.Fatal("stale health was not marked unknown")
		}
	}
	for i := 0; i < maxHealthHistoryItems+5; i++ {
		if _, err := h.database.Exec("INSERT INTO service_health_events(service_id,status,occurred_at) VALUES(?,?,?)", hidden.ID, "down", db.Timestamp(time.Now())); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := h.database.Exec("INSERT INTO service_health_events(service_id,status,occurred_at) VALUES(?,?,?)", hidden.ID, "up", db.Timestamp(time.Now().Add(-8*24*time.Hour))); err != nil {
		t.Fatal(err)
	}
	result = readResponse[healthOverview](t, h.request("GET", "/api/v1/admin/health", nil, 200))
	if len(result.Events) != maxHealthHistoryItems || result.Events[0].Status != "down" {
		t.Fatal("overview history was not bounded or included expired events")
	}
	h.request("GET", "/api/v1/admin/health?extra=true", nil, 400)
	h.cookie, h.csrf = nil, ""
	h.request("GET", "/api/v1/admin/health", nil, 401)
	if strings.Contains(h.request("GET", "/api/v1/public/health", nil, 200).Body.String(), hidden.ID) {
		t.Fatal("public health exposed the hidden service")
	}
}
