package api

import (
	"net/http"

	"nexa-home/internal/auth"
	"nexa-home/internal/notification"
)

func (s *Server) notificationRoutes() {
	s.passiveAuthenticatedGet("/api/v1/admin/notifications", func(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
		if _, err := queries(r); err != nil {
			return err
		}
		return jsonResponse(w, 200, s.notifications.Snapshot())
	})
	s.route("POST", "/api/v1/admin/notifications/test", true, func(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
		if _, err := queries(r); err != nil {
			return err
		}
		if err := s.notifications.Test(); err != nil {
			switch err {
			case notification.ErrDisabled:
				return conflict(err.Error())
			case notification.ErrRateLimited, notification.ErrQueueFull:
				w.Header().Set("Retry-After", "30")
				return &problem{status: http.StatusTooManyRequests, code: "RATE_LIMITED", message: err.Error()}
			}
			return err
		}
		return jsonResponse(w, 202, map[string]bool{"queued": true})
	})
}
