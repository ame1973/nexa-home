package api

import (
	"context"
	"crypto/tls"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
)

type diagnosticResponse struct {
	ServiceID  string  `json:"serviceId"`
	Status     string  `json:"status"`
	CheckedAt  *string `json:"checkedAt"`
	Reason     *string `json:"reason"`
	HTTPStatus *int    `json:"httpStatus"`
}

func waitDiagnostic(t *testing.T, h *harness, id, status string) diagnosticResponse {
	t.Helper()
	deadline := time.After(8 * time.Second)
	ticker := time.NewTicker(20 * time.Millisecond)
	defer ticker.Stop()
	for {
		result := readResponse[diagnosticResponse](t, h.request("GET", "/api/v1/admin/services/"+id+"/health", nil, 200))
		if result.Status == status {
			return result
		}
		select {
		case <-deadline:
			t.Fatalf("diagnostic did not become %s", status)
		case <-ticker.C:
		}
	}
}

func TestHealthFailureReasonsDoNotExposeWrappedErrors(t *testing.T) {
	for _, test := range []struct {
		name   string
		err    error
		reason string
	}{
		{"deadline", context.DeadlineExceeded, "timeout"},
		{"DNS timeout", &net.DNSError{Err: "private detail", Name: "private-host", IsTimeout: true}, "timeout"},
		{"DNS", &net.DNSError{Err: "private detail", Name: "private-host"}, "dns"},
		{"certificate", &tls.CertificateVerificationError{Err: errors.New("private certificate detail")}, "tls"},
		{"network", errors.New("private network detail"), "network"},
	} {
		t.Run(test.name, func(t *testing.T) {
			wrapped := &url.Error{Op: "Get", URL: "https://private-host/secret", Err: test.err}
			if got := healthFailureReason(wrapped); got != test.reason {
				t.Fatalf("got reason %q, want %q", got, test.reason)
			}
		})
	}
}

func TestAdminHealthDiagnosticIncludesHiddenServicesButNotTargetsOrBodies(t *testing.T) {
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
	input := serviceInput("Hidden monitored service")
	input.CategoryID, input.IsVisible = &category.ID, false
	input.HealthCheck = &HealthCheck{URL: target.URL + "/private-health-target", IntervalSeconds: 30}
	service := h.service(input)

	result := waitDiagnostic(t, h, service.ID, "down")
	if result.ServiceID != service.ID || result.CheckedAt == nil || result.Reason == nil || *result.Reason != "http" || result.HTTPStatus == nil || *result.HTTPStatus != 503 {
		t.Fatal("hidden service did not report the latest HTTP failure")
	}
	response := h.request("GET", "/api/v1/admin/services/"+service.ID+"/health", nil, 200)
	for _, private := range []string{target.URL, "private-health-target", "private-response-body"} {
		if strings.Contains(response.Body.String(), private) || strings.Contains(h.logs.String(), private) {
			t.Fatal("diagnostics exposed a target, response body or private error")
		}
	}
	visibleInput := serviceInput("Visible monitored service")
	visibleInput.HealthCheck = &HealthCheck{URL: target.URL + "/ok", IntervalSeconds: 30}
	visible := h.service(visibleInput)
	up := waitDiagnostic(t, h, visible.ID, "up")
	if up.Reason != nil || up.HTTPStatus == nil || *up.HTTPStatus != 204 {
		t.Fatal("available service did not report its HTTP status")
	}
	public := h.request("GET", "/api/v1/public/health", nil, 200)
	if !strings.Contains(public.Body.String(), visible.ID) || strings.Contains(public.Body.String(), service.ID) || strings.Contains(public.Body.String(), "httpStatus") || strings.Contains(public.Body.String(), "reason") {
		t.Fatal("public health exposed hidden services or diagnostic details")
	}

	h.server.health.mu.Lock()
	h.server.health.services[service.ID].checkedAt = time.Now().Add(-3 * time.Minute)
	h.server.health.mu.Unlock()
	stale := readResponse[diagnosticResponse](t, h.request("GET", "/api/v1/admin/services/"+service.ID+"/health", nil, 200))
	if stale.Status != "unknown" || stale.CheckedAt == nil || stale.Reason != nil || stale.HTTPStatus != nil {
		t.Fatal("stale diagnostics were presented as current")
	}

	disabled := h.service(serviceInput("Disabled monitor"))
	status := readResponse[diagnosticResponse](t, h.request("GET", "/api/v1/admin/services/"+disabled.ID+"/health", nil, 200))
	if status.Status != "disabled" || status.CheckedAt != nil || status.Reason != nil || status.HTTPStatus != nil {
		t.Fatal("a disabled monitor has a diagnostic result")
	}
	h.request("GET", "/api/v1/admin/services/"+uuid.NewString()+"/health", nil, 404)
	h.cookie, h.csrf = nil, ""
	h.request("GET", "/api/v1/admin/services/"+service.ID+"/health", nil, 401)
}
