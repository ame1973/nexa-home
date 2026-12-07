package api

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestBackupPreviewShowsValidatedModesAndAllHealthTargetsWithoutChecking(t *testing.T) {
	requests := make(chan struct{}, 2)
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		requests <- struct{}{}
		w.WriteHeader(http.StatusNoContent)
	}))
	defer target.Close()

	h, before := backupFixture(t)
	backup := cloneBackup(t, before)
	backup.Settings.AccessMode = "private"
	backup.Services[0].IsVisible = false
	backup.Services[0].HealthCheck = &HealthCheck{URL: target.URL + "/readiness?source=backup", IntervalSeconds: 30}

	cookie, csrf := h.cookie, h.csrf
	h.cookie, h.csrf = nil, ""
	h.request("POST", "/api/v1/admin/backup/validate", backup, 401)
	h.cookie, h.csrf = cookie, csrf
	response := readResponse[struct {
		ImportToken string `json:"importToken"`
		Preview     struct {
			CurrentAccessMode string `json:"currentAccessMode"`
			RestoreAccessMode string `json:"restoreAccessMode"`
			HealthChecks      []struct {
				ServiceID   string `json:"serviceId"`
				ServiceName string `json:"serviceName"`
				URL         string `json:"url"`
			} `json:"healthChecks"`
		} `json:"preview"`
	}](t, h.request("POST", "/api/v1/admin/backup/validate", backup, 200))
	if response.Preview.CurrentAccessMode != "public" || response.Preview.RestoreAccessMode != "private" {
		t.Fatal("preview does not show the current and restored access modes")
	}
	if len(response.Preview.HealthChecks) != 1 || response.Preview.HealthChecks[0].ServiceID != backup.Services[0].ID || response.Preview.HealthChecks[0].ServiceName != backup.Services[0].Name || response.Preview.HealthChecks[0].URL != backup.Services[0].HealthCheck.URL {
		t.Fatal("preview does not show the hidden service's validated health target")
	}
	select {
	case <-requests:
		t.Fatal("validation contacted the backup's health target")
	default:
	}
	sameConfiguration(t, before, h.export())
	if strings.Contains(h.logs.String(), backup.Services[0].HealthCheck.URL) || strings.Contains(h.logs.String(), response.ImportToken) {
		t.Fatal("preview leaked a health target or import token into logs")
	}

	h.restore(response.ImportToken, 200)
	select {
	case <-requests:
	case <-time.After(5 * time.Second):
		t.Fatal("the confirmed restore did not resume the health check")
	}
}
