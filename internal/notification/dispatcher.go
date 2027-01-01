// Package notification validates webhooks and delivers confirmed health transitions.
package notification

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"math"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"nexa-home/internal/config"
	"nexa-home/internal/db"
	"nexa-home/internal/security"
)

const (
	queueSize        = 128
	deliveryInterval = time.Second
	deliveryTimeout  = 5 * time.Second
	testDelay        = 30 * time.Second
)

var (
	ErrDisabled    = errors.New("Notifications are not configured")
	ErrRateLimited = errors.New("Wait before sending another test notification")
	ErrQueueFull   = errors.New("Notification queue is full")
)

type Event struct {
	Event       string  `json:"event"`
	ServiceID   *string `json:"serviceId"`
	ServiceName *string `json:"serviceName"`
	Reason      *string `json:"reason"`
	HTTPStatus  *int    `json:"httpStatus"`
	OccurredAt  string  `json:"occurredAt"`
	// Allow is checked just before delivery; it is never serialized.
	Allow func() bool `json:"-"`
}

type Status struct {
	Enabled           bool    `json:"enabled"`
	Pending           int     `json:"pending"`
	Dropped           int     `json:"dropped"`
	LastResult        string  `json:"lastResult"`
	LastAttempt       *string `json:"lastAttempt"`
	HTTPStatus        *int    `json:"httpStatus"`
	FailureThreshold  int     `json:"failureThreshold"`
	RecoveryThreshold int     `json:"recoveryThreshold"`
}

type Dispatcher struct {
	ctx               context.Context
	cancel            context.CancelFunc
	targets           []destination
	failureThreshold  int
	recoveryThreshold int
	transport         *http.Transport
	client            *http.Client
	queue             chan Event
	workers           sync.WaitGroup
	mu                sync.Mutex
	lastTest          time.Time
	status            Status
}

type destination struct{ channel, url string }

func destinations(c config.Config) ([]destination, error) {
	var result []destination
	for _, d := range []destination{{"webhook", c.NotificationWebhook}, {"ntfy", c.NotificationNtfy}, {"discord", c.NotificationDiscord}} {
		if d.url == "" {
			continue
		}
		value, err := webhookURL(d.url, c.NotificationAllowHTTP)
		if err != nil {
			return nil, errors.New(d.channel + ": " + err.Error())
		}
		result = append(result, destination{d.channel, value})
	}
	return result, nil
}

func webhookURL(endpoint string, allowHTTP bool) (string, error) {
	value, err := security.URL(endpoint)
	if err != nil || strings.Contains(endpoint, "#") {
		return "", errors.New("notification destination must be a valid HTTP(S) URL without userinfo or a fragment")
	}
	parsed, err := url.Parse(value)
	if err != nil || (parsed.Scheme == "http" && !allowHTTP) {
		return "", errors.New("HTTP notification webhooks require explicit NEXA_NOTIFICATION_ALLOW_HTTP=true")
	}
	return value, nil
}

func threshold(value int) (int, error) {
	if value == 0 {
		return 1, nil
	}
	if value < 1 || value > 10 {
		return 0, errors.New("notification thresholds must be from 1 to 10")
	}
	return value, nil
}

// ValidateConfig never returns the configured endpoint or its contents.
func ValidateConfig(c config.Config) error {
	if _, err := destinations(c); err != nil {
		return err
	}
	if _, err := threshold(c.NotificationFailureThreshold); err != nil {
		return err
	}
	_, err := threshold(c.NotificationRecoveryThreshold)
	return err
}

func New(ctx context.Context, c config.Config) (*Dispatcher, error) {
	destination, err := destinations(c)
	if err != nil {
		return nil, err
	}
	failure, err := threshold(c.NotificationFailureThreshold)
	if err != nil {
		return nil, err
	}
	recovery, err := threshold(c.NotificationRecoveryThreshold)
	if err != nil {
		return nil, err
	}
	workerContext, cancel := context.WithCancel(ctx)
	n := &Dispatcher{
		ctx: workerContext, cancel: cancel, targets: destination, failureThreshold: failure, recoveryThreshold: recovery,
		status: Status{Enabled: len(destination) > 0, LastResult: "none", FailureThreshold: failure, RecoveryThreshold: recovery},
	}
	if len(destination) == 0 {
		return n, nil
	}
	n.queue = make(chan Event, queueSize)
	n.transport = &http.Transport{Proxy: nil, DisableKeepAlives: true, DisableCompression: true, MaxResponseHeaderBytes: 16 << 10, ResponseHeaderTimeout: deliveryTimeout, TLSHandshakeTimeout: deliveryTimeout}
	n.client = &http.Client{Transport: n.transport, Timeout: deliveryTimeout, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	n.workers.Add(1)
	go n.run()
	return n, nil
}

func (n *Dispatcher) Enabled() bool { return len(n.targets) > 0 }

func (n *Dispatcher) Enqueue(event Event) bool {
	if !n.Enabled() || n.ctx.Err() != nil {
		return false
	}
	n.mu.Lock()
	defer n.mu.Unlock()
	select {
	case n.queue <- event:
		n.status.Pending++
		return true
	default:
		if n.status.Dropped < math.MaxInt32 {
			n.status.Dropped++
		}
		return false
	}
}

func (n *Dispatcher) Snapshot() Status {
	n.mu.Lock()
	defer n.mu.Unlock()
	return n.status
}

func (n *Dispatcher) Test() error {
	if !n.Enabled() {
		return ErrDisabled
	}
	now := time.Now()
	n.mu.Lock()
	if !n.lastTest.IsZero() && now.Sub(n.lastTest) < testDelay {
		n.mu.Unlock()
		return ErrRateLimited
	}
	n.lastTest = now
	n.mu.Unlock()
	if !n.Enqueue(Event{Event: "test", OccurredAt: db.Timestamp(now)}) {
		return ErrQueueFull
	}
	return nil
}

func (n *Dispatcher) run() {
	defer n.workers.Done()
	var previous time.Time
	for {
		select {
		case <-n.ctx.Done():
			return
		case event := <-n.queue:
			if delay := time.Until(previous.Add(deliveryInterval)); delay > 0 {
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

func (n *Dispatcher) deliver(event Event) {
	result, status := "sent", 0
	for _, d := range n.targets {
		if n.ctx.Err() != nil || (event.Allow != nil && !event.Allow()) {
			return
		}
		code := n.send(d, event)
		if result != "failed" {
			status = code
			if code < 200 || code >= 300 {
				result = "failed"
			}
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

func (n *Dispatcher) Close() {
	n.cancel()
	n.workers.Wait()
	if n.transport != nil {
		n.transport.CloseIdleConnections()
	}
}

func (n *Dispatcher) send(d destination, e Event) int {
	var body []byte
	contentType := "application/json"
	message := "Nexa Home · " + e.Event
	if e.ServiceName != nil {
		message += " · " + *e.ServiceName
	}
	if e.Reason != nil {
		message += " · " + *e.Reason
	}
	message += " · " + e.OccurredAt
	switch d.channel {
	case "ntfy":
		contentType = "text/plain; charset=utf-8"
		body = []byte(message)
	case "discord":
		body, _ = json.Marshal(map[string]any{"content": message, "allowed_mentions": map[string]any{"parse": []string{}}})
	default:
		body, _ = json.Marshal(e)
	}
	req, err := http.NewRequestWithContext(n.ctx, http.MethodPost, d.url, bytes.NewReader(body))
	if err != nil {
		return 0
	}
	req.Header.Set("Content-Type", contentType)
	req.Header.Set("User-Agent", "Nexa-Home-Notification")
	res, err := n.client.Do(req)
	if err != nil {
		return 0
	}
	res.Body.Close()
	return res.StatusCode
}
