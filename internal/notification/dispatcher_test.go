package notification

import (
	"context"
	"io"
	"log"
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
		err := ValidateConfig(config.Config{NotificationWebhook: test.url, NotificationAllowHTTP: test.allowHTTP})
		if (err == nil) != test.valid || (err != nil && strings.Contains(err.Error(), "private")) {
			t.Fatalf("configuration validation mismatch for case %q", test.url[:min(len(test.url), 5)])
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
	tlsDispatcher, err := New(context.Background(), config.Config{NotificationWebhook: tlsReceiver.URL})
	if err != nil {
		t.Fatal(err)
	}
	defer tlsDispatcher.Close()
	if tlsDispatcher.transport.Proxy != nil {
		t.Fatal("webhook transport unexpectedly uses a proxy")
	}
	if err := tlsDispatcher.Test(); err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(5 * time.Second)
	for tlsDispatcher.Snapshot().LastResult == "none" && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	if status := tlsDispatcher.Snapshot(); status.LastResult != "failed" || status.HTTPStatus != nil || accepted.Load() != 0 {
		t.Fatal("an untrusted TLS certificate was accepted")
	}

	times := make(chan time.Time, 2)
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		times <- time.Now()
		w.WriteHeader(204)
	}))
	t.Cleanup(receiver.Close)
	dispatcher, err := New(context.Background(), config.Config{NotificationWebhook: receiver.URL, NotificationAllowHTTP: true})
	if err != nil {
		t.Fatal(err)
	}
	defer dispatcher.Close()
	if !dispatcher.Enqueue(Event{Event: "test"}) || !dispatcher.Enqueue(Event{Event: "test"}) {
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
	dispatcher, err := New(context.Background(), config.Config{NotificationWebhook: receiver.URL, NotificationAllowHTTP: true})
	if err != nil {
		t.Fatal(err)
	}
	if !dispatcher.Enqueue(Event{Event: "test"}) {
		t.Fatal("first enqueue failed")
	}
	select {
	case <-started:
	case <-time.After(5 * time.Second):
		t.Fatal("request did not start")
	}
	for range queueSize {
		if !dispatcher.Enqueue(Event{Event: "test"}) {
			t.Fatal("queue filled too early")
		}
	}
	if dispatcher.Enqueue(Event{Event: "test"}) {
		t.Fatal("queue exceeded its bound")
	}
	status := dispatcher.Snapshot()
	if status.Pending != queueSize+1 || status.Dropped != 1 {
		t.Fatal("incorrect queue accounting")
	}
	done := make(chan struct{})
	go func() { dispatcher.Close(); close(done) }()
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

func TestQueuedNotificationGuardIsCheckedAtDelivery(t *testing.T) {
	started := make(chan struct{})
	release := make(chan struct{})
	var received atomic.Int32
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		if received.Add(1) == 1 {
			close(started)
			<-release
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	t.Cleanup(receiver.Close)
	t.Cleanup(func() {
		select {
		case <-release:
		default:
			close(release)
		}
	})
	dispatcher, err := New(context.Background(), config.Config{NotificationWebhook: receiver.URL, NotificationAllowHTTP: true})
	if err != nil {
		t.Fatal(err)
	}
	defer dispatcher.Close()
	if !dispatcher.Enqueue(Event{Event: "test"}) {
		t.Fatal("could not enqueue first notification")
	}
	select {
	case <-started:
	case <-time.After(5 * time.Second):
		t.Fatal("first notification did not start")
	}
	var allowed atomic.Bool
	allowed.Store(true)
	if !dispatcher.Enqueue(Event{Event: "down", Allow: allowed.Load}) {
		t.Fatal("could not enqueue guarded notification")
	}
	allowed.Store(false)
	close(release)
	deadline := time.Now().Add(5 * time.Second)
	for dispatcher.Snapshot().Pending != 0 && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	if dispatcher.Snapshot().Pending != 0 || received.Load() != 1 {
		t.Fatalf("stale queued notification was sent: received=%d", received.Load())
	}
}

func TestFanOutIncludesAllChannelsAfterFailure(t *testing.T) {
	var received atomic.Int32
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		switch r.URL.Path {
		case "/discord":
			if !strings.Contains(string(body), `"allowed_mentions":{"parse":[]}`) {
				t.Error("mentions enabled")
			}
		case "/ntfy":
			if !strings.HasPrefix(r.Header.Get("Content-Type"), "text/plain") || !strings.Contains(string(body), "backup_failed") {
				t.Error("bad ntfy message")
			}
		default:
			w.WriteHeader(503)
		}
		received.Add(1)
	}))
	defer receiver.Close()
	c := config.Config{NotificationAllowHTTP: true, NotificationWebhook: receiver.URL, NotificationNtfy: receiver.URL + "/ntfy", NotificationDiscord: receiver.URL + "/discord"}
	d, err := New(t.Context(), c)
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	d.deliver(Event{Event: "backup_failed"})
	status := d.Snapshot()
	if received.Load() != 3 || status.LastResult != "failed" || status.HTTPStatus == nil || *status.HTTPStatus != 503 {
		t.Fatalf("missing fanout or masked failure: %+v", status)
	}
	c.NotificationWebhook = ""
	c.NotificationAllowHTTP = false
	if err := ValidateConfig(c); err == nil || strings.Contains(err.Error(), receiver.URL) {
		t.Fatal("destination validation")
	}
}
