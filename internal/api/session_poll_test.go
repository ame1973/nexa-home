package api

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"nexa-home/internal/auth"
	"nexa-home/internal/db"
)

func TestBackgroundHealthPollingDoesNotExtendIdleSession(t *testing.T) {
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) }))
	defer target.Close()
	h := adminHarness(t)
	input := serviceInput("Monitored service")
	input.HealthCheck = &HealthCheck{URL: target.URL, IntervalSeconds: 30}
	service := h.service(input)
	settings := h.settings()
	settings.AccessMode = "private"
	h.request("PUT", "/api/v1/admin/settings", SettingsInput{SettingsFields: settings.SettingsFields, ExpectedRevision: settings.Revision}, 200)

	nearExpiry := db.Timestamp(time.Now().Add(-auth.IdleLifetime + 5*time.Minute))
	if _, err := h.database.Exec("UPDATE admin_sessions SET last_seen_at=?", nearExpiry); err != nil {
		t.Fatal(err)
	}
	for range 3 {
		h.request("GET", "/api/v1/public/health", nil, 200)
		h.request("GET", "/api/v1/admin/services/"+service.ID+"/health", nil, 200)
		h.request("GET", "/api/v1/admin/services/"+service.ID+"/health/history", nil, 200)
		h.request("GET", "/api/v1/admin/services/"+service.ID+"/maintenance", nil, 200)
		h.request("GET", "/api/v1/admin/notifications", nil, 200)
		h.request("GET", "/api/v1/admin/backup/capacity", nil, 200)
		h.request("GET", "/api/v1/admin/health", nil, 200)
		h.request("GET", "/api/v1/auth/me", nil, 200)
	}
	var seen string
	if err := h.database.QueryRow("SELECT last_seen_at FROM admin_sessions").Scan(&seen); err != nil {
		t.Fatal(err)
	}
	if seen != nearExpiry {
		t.Fatal("background polling extended the idle deadline")
	}

	h.request("GET", "/api/v1/admin/services/"+service.ID, nil, 200)
	if err := h.database.QueryRow("SELECT last_seen_at FROM admin_sessions").Scan(&seen); err != nil {
		t.Fatal(err)
	}
	if seen == nearExpiry {
		t.Fatal("an authenticated service request failed to refresh the session")
	}

	expired := db.Timestamp(time.Now().Add(-auth.IdleLifetime))
	if _, err := h.database.Exec("UPDATE admin_sessions SET last_seen_at=?", expired); err != nil {
		t.Fatal(err)
	}
	h.request("GET", "/api/v1/public/health", nil, 401)
	h.request("GET", "/api/v1/admin/services/"+service.ID+"/health", nil, 401)
	h.request("GET", "/api/v1/admin/services/"+service.ID+"/health/history", nil, 401)
	h.request("GET", "/api/v1/admin/services/"+service.ID+"/maintenance", nil, 401)
	h.request("GET", "/api/v1/admin/notifications", nil, 401)
	h.request("GET", "/api/v1/admin/backup/capacity", nil, 401)
	h.request("GET", "/api/v1/admin/health", nil, 401)
	h.request("GET", "/api/v1/auth/me", nil, 401)
}
