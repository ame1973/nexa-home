package api

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

const healthTestPath = "/api/v1/admin/health/test"

func TestHealthTestUsesMonitoringRulesWithoutSaving(t *testing.T) {
	var redirected, unsafeHeaders atomic.Int32
	destination := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		redirected.Add(1)
		w.WriteHeader(http.StatusOK)
	}))
	t.Cleanup(destination.Close)
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.Header.Get("Cookie") != "" || r.Header.Get("Authorization") != "" || r.Header.Get("Referer") != "" || r.Header.Get("User-Agent") != "Nexa-Home-Health-Check" {
			unsafeHeaders.Add(1)
		}
		switch r.URL.Path {
		case "/ok":
			w.WriteHeader(http.StatusNoContent)
		case "/redirect":
			http.Redirect(w, r, destination.URL, http.StatusFound)
		default:
			w.WriteHeader(http.StatusServiceUnavailable)
			_, _ = io.WriteString(w, "private upstream response")
		}
	}))
	t.Cleanup(target.Close)
	receiver, events := maintenanceReceiver(t)
	h := configuredNotificationHarness(t, receiver.URL)
	service := h.service(serviceInput("Unsaved health test"))

	for _, test := range []struct {
		path, status, reason string
		httpStatus           int
	}{
		{"/ok", "up", "", http.StatusNoContent},
		{"/unhealthy", "down", "http", http.StatusServiceUnavailable},
		{"/redirect", "down", "http", http.StatusFound},
	} {
		t.Run(test.path, func(t *testing.T) {
			check := HealthCheck{URL: target.URL + test.path + "?private-test-target=secret", IntervalSeconds: 60}
			response := h.request("POST", healthTestPath, check, 200)
			result := readResponse[healthTestResult](t, response)
			if result.Status != test.status || result.HTTPStatus == nil || *result.HTTPStatus != test.httpStatus {
				t.Fatalf("unexpected result: %+v", result)
			}
			if (result.Reason == nil) != (test.reason == "") || (result.Reason != nil && *result.Reason != test.reason) {
				t.Fatalf("unexpected sanitized reason: %+v", result)
			}
			for _, secret := range []string{target.URL, destination.URL, "private-test-target", "private upstream response"} {
				if strings.Contains(response.Body.String(), secret) {
					t.Fatal("health test exposed target or upstream response")
				}
			}
		})
	}
	if redirected.Load() != 0 || unsafeHeaders.Load() != 0 {
		t.Fatal("health test followed a redirect or sent unsafe headers")
	}
	current := readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+service.ID, nil, 200))
	if current.HealthCheck != nil {
		t.Fatal("one-shot test saved a health check")
	}
	var checks, history int
	if err := h.database.QueryRow(`SELECT (SELECT COUNT(*) FROM service_health_checks), (SELECT COUNT(*) FROM service_health_events)`).Scan(&checks, &history); err != nil || checks != 0 || history != 0 {
		t.Fatalf("one-shot test changed persisted monitoring data: checks=%d history=%d err=%v", checks, history, err)
	}
	select {
	case event := <-events:
		t.Fatalf("one-shot test sent a notification: %s", event.Event)
	case <-time.After(150 * time.Millisecond):
	}
	if strings.Contains(h.logs.String(), "private-test-target") || strings.Contains(h.logs.String(), target.URL) {
		t.Fatal("health test target leaked to logs")
	}
}

func TestHealthTestDoesNotChangeAnExistingMonitor(t *testing.T) {
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/saved" {
			w.WriteHeader(http.StatusNoContent)
		} else {
			w.WriteHeader(http.StatusServiceUnavailable)
		}
	}))
	t.Cleanup(target.Close)
	receiver, events := maintenanceReceiver(t)
	h := configuredNotificationHarness(t, receiver.URL)
	input := serviceInput("Existing monitor")
	input.HealthCheck = &HealthCheck{URL: target.URL + "/saved", IntervalSeconds: 30}
	service := h.service(input)
	before := waitDiagnostic(t, h, service.ID, "up")
	var historyBefore int
	if err := h.database.QueryRow("SELECT COUNT(*) FROM service_health_events WHERE service_id=?", service.ID).Scan(&historyBefore); err != nil {
		t.Fatal(err)
	}
	result := readResponse[healthTestResult](t, h.request("POST", healthTestPath, HealthCheck{URL: target.URL + "/draft", IntervalSeconds: 60}, 200))
	if result.Status != "down" || result.HTTPStatus == nil || *result.HTTPStatus != http.StatusServiceUnavailable {
		t.Fatalf("unexpected draft test result: %+v", result)
	}
	current := readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+service.ID, nil, 200))
	if current.HealthCheck == nil || *current.HealthCheck != *input.HealthCheck {
		t.Fatal("testing a draft changed the saved health check")
	}
	after := waitDiagnostic(t, h, service.ID, "up")
	if before.CheckedAt == nil || after.CheckedAt == nil || *before.CheckedAt != *after.CheckedAt {
		t.Fatal("draft test replaced the saved health status")
	}
	var historyAfter int
	if err := h.database.QueryRow("SELECT COUNT(*) FROM service_health_events WHERE service_id=?", service.ID).Scan(&historyAfter); err != nil || historyAfter != historyBefore {
		t.Fatalf("draft test changed saved history: before=%d after=%d err=%v", historyBefore, historyAfter, err)
	}
	select {
	case event := <-events:
		t.Fatalf("draft test sent a notification: %s", event.Event)
	case <-time.After(150 * time.Millisecond):
	}
}

func TestHealthTestValidatesAndRequiresSessionAndCSRF(t *testing.T) {
	var calls atomic.Int32
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		calls.Add(1)
		w.WriteHeader(http.StatusNoContent)
	}))
	t.Cleanup(target.Close)
	h := adminHarness(t)
	for _, check := range []any{
		HealthCheck{URL: "javascript:alert(1)", IntervalSeconds: 60},
		HealthCheck{URL: "http://user:secret@127.0.0.1/health", IntervalSeconds: 60},
		HealthCheck{URL: target.URL + "/health#fragment", IntervalSeconds: 60},
		HealthCheck{URL: target.URL, IntervalSeconds: 29},
		HealthCheck{URL: target.URL, IntervalSeconds: 86401},
		map[string]any{"url": target.URL, "intervalSeconds": 60, "extra": true},
		nil,
	} {
		h.request("POST", healthTestPath, check, 400)
	}
	h.request("POST", healthTestPath+"?extra=1", HealthCheck{URL: target.URL, IntervalSeconds: 60}, 400)
	h.request("POST", healthTestPath, map[string]any{"url": strings.Repeat("x", JSONLimit), "intervalSeconds": 60}, 413)
	cookie, csrf := h.cookie, h.csrf
	h.cookie, h.csrf = nil, ""
	h.request("POST", healthTestPath, HealthCheck{URL: target.URL, IntervalSeconds: 60}, 401)
	h.cookie, h.csrf = cookie, csrf

	body, err := json.Marshal(HealthCheck{URL: target.URL, IntervalSeconds: 60})
	if err != nil {
		t.Fatal(err)
	}
	for _, test := range []struct{ name, requestOrigin, token string }{
		{"missing csrf", origin, ""},
		{"wrong origin", "https://other.example.test", csrf},
	} {
		t.Run(test.name, func(t *testing.T) {
			r := httptest.NewRequest("POST", origin+healthTestPath, bytes.NewReader(body))
			r.AddCookie(cookie)
			r.Header.Set("Origin", test.requestOrigin)
			r.Header.Set("Content-Type", "application/json")
			if test.token != "" {
				r.Header.Set("X-CSRF-Token", test.token)
			}
			w := httptest.NewRecorder()
			h.server.ServeHTTP(w, r)
			if w.Code != http.StatusForbidden {
				t.Fatalf("expected 403, got %d", w.Code)
			}
		})
	}
	if calls.Load() != 0 {
		t.Fatal("invalid or unauthorized requests triggered a probe")
	}
}

func TestHealthTestSanitizesTLSFailures(t *testing.T) {
	target := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) }))
	target.Config.ErrorLog = log.New(io.Discard, "", 0)
	target.StartTLS()
	t.Cleanup(target.Close)
	h := adminHarness(t)
	response := h.request("POST", healthTestPath, HealthCheck{URL: target.URL + "/private-path", IntervalSeconds: 60}, 200)
	result := readResponse[healthTestResult](t, response)
	if result.Status != "down" || result.Reason == nil || *result.Reason != "tls" || result.HTTPStatus != nil {
		t.Fatalf("unexpected TLS result: %+v", result)
	}
	if strings.Contains(response.Body.String(), "private-path") || strings.Contains(response.Body.String(), "certificate") {
		t.Fatal("health test exposed private target or raw TLS error")
	}
}

func TestHealthTestBoundsConcurrentRequests(t *testing.T) {
	started := make(chan struct{}, maxConcurrentHealthTests+1)
	release := make(chan struct{})
	var releaseOnce sync.Once
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		started <- struct{}{}
		select {
		case <-release:
			w.WriteHeader(http.StatusNoContent)
		case <-r.Context().Done():
		}
	}))
	t.Cleanup(target.Close)
	h := adminHarness(t)
	t.Cleanup(func() { releaseOnce.Do(func() { close(release) }) })
	body, err := json.Marshal(HealthCheck{URL: target.URL, IntervalSeconds: 60})
	if err != nil {
		t.Fatal(err)
	}
	results := make(chan int, maxConcurrentHealthTests)
	for range maxConcurrentHealthTests {
		go func() {
			r := httptest.NewRequest("POST", origin+healthTestPath, bytes.NewReader(body))
			r.AddCookie(h.cookie)
			r.Header.Set("Origin", origin)
			r.Header.Set("Content-Type", "application/json")
			r.Header.Set("X-CSRF-Token", h.csrf)
			w := httptest.NewRecorder()
			h.server.ServeHTTP(w, r)
			results <- w.Code
		}()
	}
	for range maxConcurrentHealthTests {
		select {
		case <-started:
		case <-time.After(5 * time.Second):
			t.Fatal("health tests did not reach the target")
		}
	}
	limited := h.request("POST", healthTestPath, HealthCheck{URL: target.URL, IntervalSeconds: 60}, 429)
	if limited.Header().Get("Retry-After") != "5" {
		t.Fatal("missing health-test retry hint")
	}
	releaseOnce.Do(func() { close(release) })
	for range maxConcurrentHealthTests {
		select {
		case status := <-results:
			if status != http.StatusOK {
				t.Fatalf("concurrent request returned %d", status)
			}
		case <-time.After(5 * time.Second):
			t.Fatal("health test did not complete")
		}
	}
	h.request("POST", healthTestPath, HealthCheck{URL: target.URL, IntervalSeconds: 60}, 200)
}

func TestHealthTestCancellationReleasesSlot(t *testing.T) {
	started := make(chan struct{}, 1)
	target := httptest.NewServer(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		started <- struct{}{}
		<-r.Context().Done()
	}))
	t.Cleanup(target.Close)
	h := adminHarness(t)
	body, err := json.Marshal(HealthCheck{URL: target.URL, IntervalSeconds: 60})
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	r := httptest.NewRequest("POST", origin+healthTestPath, bytes.NewReader(body)).WithContext(ctx)
	r.AddCookie(h.cookie)
	r.Header.Set("Origin", origin)
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("X-CSRF-Token", h.csrf)
	done := make(chan struct{})
	go func() {
		h.server.ServeHTTP(httptest.NewRecorder(), r)
		close(done)
	}()
	select {
	case <-started:
	case <-time.After(5 * time.Second):
		t.Fatal("health test did not start")
	}
	cancel()
	select {
	case <-done:
	case <-time.After(5 * time.Second):
		t.Fatal("cancelled health test did not stop")
	}
	if count := len(h.server.health.testSlots); count != 0 {
		t.Fatalf("cancelled health test retained %d slots", count)
	}
}
