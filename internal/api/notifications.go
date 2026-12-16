package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"nexa-home/internal/auth"
	"nexa-home/internal/config"
	"nexa-home/internal/db"
	"nexa-home/internal/security"
)

const (
	notificationQueueSize = 128
	notificationInterval  = time.Second
	notificationTimeout   = 5 * time.Second
	notificationTestDelay = 30 * time.Second
)

type notificationEvent struct {
	Event       string  `json:"event"`
	ServiceID   *string `json:"serviceId"`
	ServiceName *string `json:"serviceName"`
	Reason      *string `json:"reason"`
	HTTPStatus  *int    `json:"httpStatus"`
	OccurredAt  string  `json:"occurredAt"`
	source      *monitoredService
	generation  uint64
}

type notificationStatus struct {
	Enabled           bool    `json:"enabled"`
	Pending           int     `json:"pending"`
	Dropped           int     `json:"dropped"`
	LastResult        string  `json:"lastResult"`
	LastAttempt       *string `json:"lastAttempt"`
	HTTPStatus        *int    `json:"httpStatus"`
	FailureThreshold  int     `json:"failureThreshold"`
	RecoveryThreshold int     `json:"recoveryThreshold"`
}

type notificationDispatcher struct {
	ctx               context.Context
	cancel            context.CancelFunc
	url               string
	failureThreshold  int
	recoveryThreshold int
	transport         *http.Transport
	client            *http.Client
	queue             chan notificationEvent
	workers           sync.WaitGroup
	mu                sync.Mutex
	lastTest          time.Time
	status            notificationStatus
	allow             func(notificationEvent) bool
}

func notificationURL(c config.Config) (string, error) {
	if c.NotificationWebhook == "" {
		return "", nil
	}
	value, err := security.URL(c.NotificationWebhook)
	if err != nil || strings.Contains(c.NotificationWebhook, "#") {
		return "", errors.New("NEXA_NOTIFICATION_WEBHOOK must be a valid HTTP(S) URL without userinfo or a fragment")
	}
	parsed, err := url.Parse(value)
	if err != nil || (parsed.Scheme == "http" && !c.NotificationAllowHTTP) {
		return "", errors.New("HTTP notification webhooks require explicit NEXA_NOTIFICATION_ALLOW_HTTP=true")
	}
	return value, nil
}

func notificationThreshold(value int) (int, error) {
	if value == 0 {
		return 1, nil
	}
	if value < 1 || value > 10 {
		return 0, errors.New("notification thresholds must be from 1 to 10")
	}
	return value, nil
}

// ValidateNotificationConfig never returns the configured endpoint or its contents.
func ValidateNotificationConfig(c config.Config) error {
	if _, err := notificationURL(c); err != nil {
		return err
	}
	if _, err := notificationThreshold(c.NotificationFailureThreshold); err != nil {
		return err
	}
	_, err := notificationThreshold(c.NotificationRecoveryThreshold)
	return err
}

func newNotificationDispatcher(ctx context.Context, c config.Config) (*notificationDispatcher, error) {
	destination, err := notificationURL(c)
	if err != nil {
		return nil, err
	}
	failure, err := notificationThreshold(c.NotificationFailureThreshold)
	if err != nil {
		return nil, err
	}
	recovery, err := notificationThreshold(c.NotificationRecoveryThreshold)
	if err != nil {
		return nil, err
	}
	workerContext, cancel := context.WithCancel(ctx)
	n := &notificationDispatcher{
		ctx: workerContext, cancel: cancel, url: destination, failureThreshold: failure, recoveryThreshold: recovery,
		status: notificationStatus{Enabled: destination != "", LastResult: "none", FailureThreshold: failure, RecoveryThreshold: recovery},
	}
	if destination == "" {
		return n, nil
	}
	n.queue = make(chan notificationEvent, notificationQueueSize)
	n.transport = &http.Transport{Proxy: nil, DisableKeepAlives: true, DisableCompression: true, MaxResponseHeaderBytes: 16 << 10, ResponseHeaderTimeout: notificationTimeout, TLSHandshakeTimeout: notificationTimeout}
	n.client = &http.Client{Transport: n.transport, Timeout: notificationTimeout, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	n.workers.Add(1)
	go n.run()
	return n, nil
}

func (n *notificationDispatcher) enqueue(event notificationEvent) bool {
	if n.url == "" || n.ctx.Err() != nil {
		return false
	}
	n.mu.Lock()
	defer n.mu.Unlock()
	select {
	case n.queue <- event:
		n.status.Pending++
		return true
	default:
		if n.status.Dropped < MaxPosition {
			n.status.Dropped++
		}
		return false
	}
}

func (n *notificationDispatcher) snapshot() notificationStatus {
	n.mu.Lock()
	defer n.mu.Unlock()
	return n.status
}

func (n *notificationDispatcher) test() error {
	if n.url == "" {
		return conflict("Notifications are not configured")
	}
	now := time.Now()
	n.mu.Lock()
	if !n.lastTest.IsZero() && now.Sub(n.lastTest) < notificationTestDelay {
		n.mu.Unlock()
		return &problem{status: 429, code: "RATE_LIMITED", message: "Wait before sending another test notification"}
	}
	n.lastTest = now
	n.mu.Unlock()
	if !n.enqueue(notificationEvent{Event: "test", OccurredAt: db.Timestamp(now)}) {
		return &problem{status: 429, code: "RATE_LIMITED", message: "Notification queue is full"}
	}
	return nil
}

func (n *notificationDispatcher) run() {
	defer n.workers.Done()
	var previous time.Time
	for {
		select {
		case <-n.ctx.Done():
			return
		case event := <-n.queue:
			if delay := time.Until(previous.Add(notificationInterval)); delay > 0 {
				timer := time.NewTimer(delay)
				select {
				case <-n.ctx.Done():
					timer.Stop()
					return
				case <-timer.C:
				}
			}
			n.deliver(event)
			n.mu.Lock()
			n.status.Pending--
			n.mu.Unlock()
			previous = time.Now()
		}
	}
}

func (n *notificationDispatcher) deliver(event notificationEvent) {
	// Events queued before maintenance must not be sent while it is active.
	// A request already in flight cannot be recalled.
	if n.allow != nil && !n.allow(event) {
		return
	}
	body, err := json.Marshal(event)
	if err != nil {
		return
	}
	request, err := http.NewRequestWithContext(n.ctx, http.MethodPost, n.url, bytes.NewReader(body))
	if err != nil {
		return
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("User-Agent", "Nexa-Home-Notification")
	response, requestErr := n.client.Do(request)
	status, result := 0, "failed"
	if requestErr == nil {
		status = response.StatusCode
		response.Body.Close()
		if status >= 200 && status < 300 {
			result = "sent"
		}
	}
	if n.ctx.Err() != nil {
		return
	}
	now := db.Timestamp(time.Now())
	n.mu.Lock()
	n.status.LastResult, n.status.LastAttempt = result, &now
	n.status.HTTPStatus = nil
	if status != 0 {
		n.status.HTTPStatus = &status
	}
	n.mu.Unlock()
}

func (n *notificationDispatcher) close() {
	n.cancel()
	n.workers.Wait()
	if n.transport != nil {
		n.transport.CloseIdleConnections()
	}
}

func (s *Server) notificationRoutes() {
	s.passiveAuthenticatedGet("/api/v1/admin/notifications", func(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
		if _, err := queries(r); err != nil {
			return err
		}
		return jsonResponse(w, 200, s.notifications.snapshot())
	})
	s.route("POST", "/api/v1/admin/notifications/test", true, func(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
		if _, err := queries(r); err != nil {
			return err
		}
		if err := s.notifications.test(); err != nil {
			if p, ok := err.(*problem); ok && p.status == 429 {
				w.Header().Set("Retry-After", "30")
			}
			return err
		}
		return jsonResponse(w, 202, map[string]bool{"queued": true})
	})
}
