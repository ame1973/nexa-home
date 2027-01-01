package api

import (
	"net/http"
	"net/http/httptest"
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

func TestSearchRefresh(t *testing.T) {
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
}
