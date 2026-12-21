package api

import (
	"net/http"

	"nexa-home/internal/auth"
	"nexa-home/internal/health"
)

type healthTestResult struct {
	Status     string  `json:"status"`
	Reason     *string `json:"reason"`
	HTTPStatus *int    `json:"httpStatus"`
}

// testHealthCheck probes only an explicitly supplied draft. It never installs
// a monitor, records a health event or queues a notification.
func (s *Server) testHealthCheck(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	if _, err := queries(r); err != nil {
		return err
	}
	var check HealthCheck
	if err := s.decode(w, r, &check, JSONLimit); err != nil {
		return err
	}
	if err := validateHealthCheck(&check); err != nil {
		return err
	}
	select {
	case s.health.testSlots <- struct{}{}:
		defer func() { <-s.health.testSlots }()
	default:
		w.Header().Set("Retry-After", "5")
		return &problem{status: http.StatusTooManyRequests, code: "RATE_LIMITED", message: "Too many health tests are running"}
	}
	status, reason, httpStatus := health.Probe(r.Context(), s.health.client, check.URL)
	result := healthTestResult{Status: status}
	if reason != "" {
		result.Reason = &reason
	}
	if httpStatus != 0 {
		result.HTTPStatus = &httpStatus
	}
	return jsonResponse(w, http.StatusOK, result)
}
