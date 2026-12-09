package api

import (
	"context"
	"encoding/json"
	"io"
	"log"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"nexa-home/internal/config"
)

func TestNotificationConfigurationDoesNotDiscloseDestination(t *testing.T) {
	for _, test := range []struct {
		url       string
		allowHTTP bool
		valid     bool
	}{
		{"", false, true},
		{"https://example.test/hook?secret=private", false, true},
		{"http://127.0.0.1/hook", false, false},
		{"http://127.0.0.1/hook", true, true},
		{"https://user:private@example.test/hook", false, false},
		{"https://example.test/hook#private", false, false},
		{"https://example.test/%0aprivate", false, false},
		{"file:///private", false, false},
	} {
		err := ValidateNotificationConfig(config.Config{NotificationWebhook: test.url, NotificationAllowHTTP: test.allowHTTP})
		if (err == nil) != test.valid || (err != nil && strings.Contains(err.Error(), "private")) {
			t.Fatalf("configuration validation mismatch for case %q", test.url[:min(len(test.url), 5)])
		}
	}
}

func configuredNotificationHarness(t *testing.T, destination string) *harness {
	t.Helper()
	return configuredNotificationHarnessWithThresholds(t, destination, 1, 1)
}

func configuredNotificationHarnessWithThresholds(t *testing.T, destination string, failure, recovery int) *harness {
	t.Helper()
	h := adminHarness(t)
	if err := h.server.Close(); err != nil {
		t.Fatal(err)
	}
	c := h.server.config
	c.NotificationWebhook, c.NotificationAllowHTTP = destination, true
	c.NotificationFailureThreshold, c.NotificationRecoveryThreshold = failure, recovery
	server, _, err := New(context.Background(), c, h.database, slog.New(slog.NewJSONHandler(h.logs, nil)), nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { server.Close() })
	h.server = server
	return h
}

func receiveNotification(t *testing.T, events <-chan notificationEvent) notificationEvent {
	t.Helper()
	select {
	case event := <-events:
		return event
	case <-time.After(5 * time.Second):
		t.Fatal("notification was not delivered")
		return notificationEvent{}
	}
}

func TestNotificationsTransitionsAndPrivateStatus(t *testing.T) {
	events := make(chan notificationEvent, 10)
	var unwantedHeaders atomic.Bool
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.Header.Get("Cookie") != "" || r.Header.Get("Authorization") != "" || r.Header.Get("Referer") != "" || r.Header.Get("Content-Type") != "application/json" {
			unwantedHeaders.Store(true)
		}
		var event notificationEvent
		if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&event); err != nil {
			unwantedHeaders.Store(true)
		}
		events <- event
		w.WriteHeader(204)
	}))
	t.Cleanup(receiver.Close)
	health := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) }))
	t.Cleanup(health.Close)
	h := configuredNotificationHarness(t, receiver.URL+"/secret-webhook?token=private")
	input := serviceInput("Hidden service")
	input.IsVisible = false
	input.HealthCheck = &HealthCheck{URL: health.URL + "/private-health", IntervalSeconds: 30}
	service := h.service(input)
	waitDiagnostic(t, h, service.ID, "up")
	h.server.health.mu.RLock()
	entry := h.server.health.services[service.ID]
	h.server.health.mu.RUnlock()
	// A failed history write must not prevent the alert from being delivered.
	if _, err := h.database.Exec(`CREATE TRIGGER reject_notification_history BEFORE INSERT ON service_health_events BEGIN SELECT RAISE(ABORT,'synthetic failure'); END`); err != nil {
		t.Fatal(err)
	}
	h.server.health.observe(context.Background(), service.ID, entry, "down", "http", 503, false)
	h.server.health.observe(context.Background(), service.ID, entry, "down", "http", 503, false)
	down := receiveNotification(t, events)
	if down.Event != "down" || down.ServiceID == nil || *down.ServiceID != service.ID || down.ServiceName == nil || *down.ServiceName != input.Name || down.Reason == nil || *down.Reason != "http" || down.HTTPStatus == nil || *down.HTTPStatus != 503 {
		t.Fatal("incorrect outage event")
	}
	if _, err := h.database.Exec("DROP TRIGGER reject_notification_history"); err != nil {
		t.Fatal(err)
	}
	h.server.health.observe(context.Background(), service.ID, entry, "up", "", 200, false)
	up := receiveNotification(t, events)
	if up.Event != "recovered" || up.Reason != nil || up.ServiceID == nil || *up.ServiceID != service.ID {
		t.Fatal("incorrect recovery event")
	}
	select {
	case <-events:
		t.Fatal("duplicate or initial success event was sent")
	default:
	}
	response := h.request("GET", "/api/v1/admin/notifications", nil, 200)
	for _, secret := range []string{"secret-webhook", "token=private", "private-health", receiver.URL, health.URL} {
		if strings.Contains(response.Body.String(), secret) || strings.Contains(h.logs.String(), secret) {
			t.Fatal("notification status or logs exposed a destination")
		}
	}
	if unwantedHeaders.Load() {
		t.Fatal("notification included unexpected credentials or invalid content")
	}
	h.request("GET", "/api/v1/admin/notifications?extra=1", nil, 400)
	h.request("POST", "/api/v1/admin/notifications/test", nil, 202)
	testEvent := receiveNotification(t, events)
	if testEvent.Event != "test" || testEvent.ServiceID != nil || testEvent.ServiceName != nil {
		t.Fatal("test event included service information")
	}
	h.request("POST", "/api/v1/admin/notifications/test", nil, 429)
	for _, originHeader := range []string{"", "https://other.example"} {
		r := httptest.NewRequest("POST", origin+"/api/v1/admin/notifications/test", nil)
		r.AddCookie(h.cookie)
		r.Header.Set("X-CSRF-Token", h.csrf)
		if originHeader != "" {
			r.Header.Set("Origin", originHeader)
		}
		w := httptest.NewRecorder()
		h.server.ServeHTTP(w, r)
		if w.Code != 403 {
			t.Fatal("missing or foreign origin was accepted")
		}
	}
	r := httptest.NewRequest("POST", origin+"/api/v1/admin/notifications/test", nil)
	r.AddCookie(h.cookie)
	r.Header.Set("Origin", origin)
	w := httptest.NewRecorder()
	h.server.ServeHTTP(w, r)
	if w.Code != 403 {
		t.Fatal("missing CSRF was accepted")
	}
	h.cookie, h.csrf = nil, ""
	h.request("GET", "/api/v1/admin/notifications", nil, 401)
	h.request("POST", "/api/v1/admin/notifications/test", nil, 401)
}

func TestNotificationFirstDownAndNoInitialRecovery(t *testing.T) {
	events := make(chan notificationEvent, 3)
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var event notificationEvent
		if json.NewDecoder(r.Body).Decode(&event) == nil {
			events <- event
		}
		w.WriteHeader(204)
	}))
	t.Cleanup(receiver.Close)
	health := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(503) }))
	t.Cleanup(health.Close)
	h := configuredNotificationHarness(t, receiver.URL)
	input := serviceInput("Initially down")
	input.HealthCheck = &HealthCheck{URL: health.URL, IntervalSeconds: 30}
	service := h.service(input)
	event := receiveNotification(t, events)
	if event.Event != "down" || event.ServiceID == nil || *event.ServiceID != service.ID {
		t.Fatal("initial down state did not create an outage event")
	}
	h.server.health.mu.RLock()
	entry := h.server.health.services[service.ID]
	h.server.health.mu.RUnlock()
	h.server.health.observe(context.Background(), service.ID, entry, "down", "http", 503, false)
	select {
	case <-events:
		t.Fatal("unchanged outage was sent twice")
	default:
	}
}

func TestNotificationsDisabledAndRedirects(t *testing.T) {
	h := adminHarness(t)
	status := readResponse[notificationStatus](t, h.request("GET", "/api/v1/admin/notifications", nil, 200))
	if status.Enabled || status.Pending != 0 || status.LastResult != "none" {
		t.Fatal("notifications must be disabled by default")
	}
	h.request("POST", "/api/v1/admin/notifications/test", nil, 409)
	var redirected atomic.Int32
	other := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { redirected.Add(1); w.WriteHeader(204) }))
	t.Cleanup(other.Close)
	redirect := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, other.URL, http.StatusTemporaryRedirect)
	}))
	t.Cleanup(redirect.Close)
	dispatcher, err := newNotificationDispatcher(context.Background(), config.Config{NotificationWebhook: redirect.URL, NotificationAllowHTTP: true})
	if err != nil {
		t.Fatal(err)
	}
	defer dispatcher.close()
	if err := dispatcher.test(); err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(5 * time.Second)
	for dispatcher.snapshot().LastResult == "none" && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	status = dispatcher.snapshot()
	if status.LastResult != "failed" || status.HTTPStatus == nil || *status.HTTPStatus != 307 || redirected.Load() != 0 {
		t.Fatal("redirect must fail without contacting its destination")
	}
}

func TestNotificationFailureDoesNotExposeWebhookQuery(t *testing.T) {
	var followed atomic.Int32
	other := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		followed.Add(1)
		w.WriteHeader(204)
	}))
	t.Cleanup(other.Close)
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, other.URL, http.StatusTemporaryRedirect)
	}))
	t.Cleanup(receiver.Close)
	h := configuredNotificationHarness(t, receiver.URL+"/private-path?token=private-query")
	h.request("POST", "/api/v1/admin/notifications/test", nil, 202)
	deadline := time.Now().Add(5 * time.Second)
	for h.server.notifications.snapshot().LastResult == "none" && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	status := h.request("GET", "/api/v1/admin/notifications", nil, 200)
	if h.server.notifications.snapshot().LastResult != "failed" || followed.Load() != 0 {
		t.Fatal("redirected notification did not fail closed")
	}
	for _, value := range []string{"private-path", "private-query", receiver.URL} {
		if strings.Contains(status.Body.String(), value) || strings.Contains(h.logs.String(), value) {
			t.Fatal("webhook URL was disclosed by failure handling")
		}
	}
}

func TestNotificationTLSVerificationAndDeliveryPacing(t *testing.T) {
	var accepted atomic.Int32
	tlsReceiver := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		accepted.Add(1)
		w.WriteHeader(204)
	}))
	tlsReceiver.Config.ErrorLog = log.New(io.Discard, "", 0)
	tlsReceiver.StartTLS()
	t.Cleanup(tlsReceiver.Close)
	tlsDispatcher, err := newNotificationDispatcher(context.Background(), config.Config{NotificationWebhook: tlsReceiver.URL})
	if err != nil {
		t.Fatal(err)
	}
	defer tlsDispatcher.close()
	if tlsDispatcher.transport.Proxy != nil {
		t.Fatal("webhook transport unexpectedly uses a proxy")
	}
	if err := tlsDispatcher.test(); err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(5 * time.Second)
	for tlsDispatcher.snapshot().LastResult == "none" && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	if status := tlsDispatcher.snapshot(); status.LastResult != "failed" || status.HTTPStatus != nil || accepted.Load() != 0 {
		t.Fatal("an untrusted TLS certificate was accepted")
	}

	times := make(chan time.Time, 2)
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		times <- time.Now()
		w.WriteHeader(204)
	}))
	t.Cleanup(receiver.Close)
	dispatcher, err := newNotificationDispatcher(context.Background(), config.Config{NotificationWebhook: receiver.URL, NotificationAllowHTTP: true})
	if err != nil {
		t.Fatal(err)
	}
	defer dispatcher.close()
	if !dispatcher.enqueue(notificationEvent{Event: "test"}) || !dispatcher.enqueue(notificationEvent{Event: "test"}) {
		t.Fatal("could not enqueue pacing test")
	}
	var first time.Time
	select {
	case first = <-times:
	case <-time.After(5 * time.Second):
		t.Fatal("first paced notification was not sent")
	}
	select {
	case second := <-times:
		if second.Sub(first) < 900*time.Millisecond {
			t.Fatal("notifications were sent without the global interval")
		}
	case <-time.After(5 * time.Second):
		t.Fatal("second paced notification was not sent")
	}
}

func TestNotificationQueueIsBoundedAndShutdownCancels(t *testing.T) {
	started := make(chan struct{})
	cancelled := make(chan struct{})
	release := make(chan struct{})
	defer close(release)
	receiver := httptest.NewServer(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		_, _ = io.Copy(io.Discard, r.Body)
		close(started)
		select {
		case <-r.Context().Done():
			close(cancelled)
		case <-release:
		}
	}))
	t.Cleanup(receiver.Close)
	dispatcher, err := newNotificationDispatcher(context.Background(), config.Config{NotificationWebhook: receiver.URL, NotificationAllowHTTP: true})
	if err != nil {
		t.Fatal(err)
	}
	if !dispatcher.enqueue(notificationEvent{Event: "test"}) {
		t.Fatal("first enqueue failed")
	}
	select {
	case <-started:
	case <-time.After(5 * time.Second):
		t.Fatal("request did not start")
	}
	for range notificationQueueSize {
		if !dispatcher.enqueue(notificationEvent{Event: "test"}) {
			t.Fatal("queue filled too early")
		}
	}
	if dispatcher.enqueue(notificationEvent{Event: "test"}) {
		t.Fatal("queue exceeded its bound")
	}
	status := dispatcher.snapshot()
	if status.Pending != notificationQueueSize+1 || status.Dropped != 1 {
		t.Fatal("incorrect queue accounting")
	}
	done := make(chan struct{})
	go func() { dispatcher.close(); close(done) }()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("shutdown did not cancel the request")
	}
	select {
	case <-cancelled:
	case <-time.After(2 * time.Second):
		t.Fatal("receiver did not observe cancellation")
	}
}
