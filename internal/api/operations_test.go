package api

import (
	"net/http"
	"net/http/httptest"
	"net/netip"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"nexa-home/internal/health"
)

func TestHealthConditionalVisibilityAndSamples(t *testing.T) {
	h := adminHarness(t)
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(204) }))
	defer receiver.Close()
	input := serviceInput("Metrics")
	input.HealthCheck = &HealthCheck{URL: receiver.URL, IntervalSeconds: 30}
	svc := h.service(input)
	waitHealth(t, h, svc.ID, "up")
	path := "/api/v1/admin/services/" + svc.ID
	check := func() {
		t.Helper()
		result := readResponse[HealthDiagnostic](t, h.request("GET", path+"/health", nil, 200))
		if len(result.Hours) != 1 || result.Hours[0].Checks != 1 || result.Hours[0].Successes != 1 {
			t.Fatalf("unexpected scheduled metrics: %+v", result.Hours)
		}
	}
	check()
	h.server.health.flushMetrics(t.Context())
	check()
	body, err := h.server.exportJSON(t.Context(), true)
	if err != nil || verifySnapshot(body) != nil || strings.Contains(string(body), "elapsedUs") {
		t.Fatal("portable export", err)
	}
	const url = "/api/v1/public/health"
	tag := h.request("GET", url, nil, 200).Header().Get("ETag")
	conditional := func(want int) {
		r := httptest.NewRequest("GET", origin+url, nil)
		r.Header.Set("If-None-Match", tag)
		w := httptest.NewRecorder()
		h.server.ServeHTTP(w, r)
		if tag == "" || w.Code != want || (want == 304 && w.Body.Len() != 0) || strings.Contains(w.Body.String(), svc.ID) {
			t.Fatalf("conditional response %d, want %d", w.Code, want)
		}
		tag = w.Header().Get("ETag")
	}
	conditional(304)
	input.IsVisible = false
	h.request("PUT", path, input, 200)
	conditional(200)
	conditional(304)
	settings := h.settings()
	settings.AccessMode = "private"
	h.request("PUT", "/api/v1/admin/settings", SettingsInput{SettingsFields: settings.SettingsFields, ExpectedRevision: settings.Revision}, 200)
	conditional(401)
	now := time.Now()
	samples := health.Pending{}
	samples.Record(now.Add(-721*time.Hour), false, time.Second)
	if err := health.Flush(t.Context(), h.database, now, map[string]health.Pending{svc.ID: samples}); err != nil {
		t.Fatal(err)
	}
	var count int
	if err := h.database.QueryRow("SELECT count(*) FROM service_health_hours").Scan(&count); err != nil || count != 1 {
		t.Fatal("expiry", err, count)
	}
	h.request("DELETE", path, nil, 204)
	if err := h.database.QueryRow("SELECT count(*) FROM service_health_hours").Scan(&count); err != nil || count != 0 {
		t.Fatal("cascade", err, count)
	}
}

func TestSearchRefreshAndNetworkChoice(t *testing.T) {
	h := adminHarness(t)
	search := func(want int) {
		t.Helper()
		page := readResponse[ServicePage](t, h.request("GET", "/api/v1/admin/services?q=needle&sort=manual", nil, 200))
		if page.Total != want {
			t.Fatal("stale catalog", page.Total)
		}
	}
	search(0)
	service := h.service(serviceInput("needle"))
	search(1)
	h.request("PUT", "/api/v1/admin/services/"+service.ID, serviceInput("other"), 200)
	search(0)
	h.server.config.LAN = []netip.Prefix{netip.MustParsePrefix("10.0.0.0/8")}
	for _, test := range []struct{ peer, want string }{{"10.0.0.10:54000", "lan"}, {"192.0.2.5:54000", "wan"}} {
		r := httptest.NewRequest("GET", origin+"/api/v1/auth/me", nil)
		r.RemoteAddr = test.peer
		r.Header.Set("X-Forwarded-For", "10.1.2.3")
		r.AddCookie(h.cookie)
		w := httptest.NewRecorder()
		h.server.ServeHTTP(w, r)
		if mode := readResponse[map[string]string](t, w)["recommendedLinkMode"]; mode != test.want {
			t.Fatalf("mode %q, expected %q", mode, test.want)
		}
	}
}

func TestScheduledBackupRestart(t *testing.T) {
	h := adminHarness(t)
	h.service(serviceInput("Scheduled service"))
	cfg := h.server.config
	if err := h.server.Close(); err != nil {
		t.Fatal(err)
	}
	cfg.BackupSchedule = "monthly"
	cfg.BackupKeep = 1
	cfg.BackupDir = filepath.Join(t.TempDir(), "snapshots")
	start := func(want string) {
		t.Helper()
		server, _, err := New(t.Context(), cfg, h.database, nil, nil)
		if err != nil {
			t.Fatal(err)
		}
		defer server.Close()
		deadline := time.Now().Add(5 * time.Second)
		for {
			state := server.backupState.Load()
			if state != nil && state.LastResult == want {
				return
			}
			if state == nil || state.LastResult != "waiting" || time.Now().After(deadline) {
				t.Fatalf("expected %s, got %+v", want, state)
			}
			time.Sleep(10 * time.Millisecond)
		}
	}
	start("ready")
	entries, err := os.ReadDir(cfg.BackupDir)
	if err != nil || len(entries) != 1 {
		t.Fatalf("expected one scheduled file, got %d: %v", len(entries), err)
	}
	path := filepath.Join(cfg.BackupDir, entries[0].Name())
	body, err := os.ReadFile(path)
	if err != nil || verifySnapshot(body) != nil || !strings.Contains(string(body), "Scheduled service") {
		t.Fatal("scheduled snapshot is incomplete", err)
	}
	old := filepath.Join(cfg.BackupDir, "nexa-auto-monthly-20000101.json")
	if err := os.WriteFile(old, body, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte("{}"), 0600); err != nil {
		t.Fatal(err)
	}
	start("failed")
	if saved, err := os.ReadFile(old); err != nil || string(saved) != string(body) {
		t.Fatal("damaged current file caused removal of a good snapshot")
	}
}
