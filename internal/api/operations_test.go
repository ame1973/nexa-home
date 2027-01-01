package api

import "testing"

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
