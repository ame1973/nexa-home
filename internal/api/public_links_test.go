package api

import (
	"net/http"
	"strings"
	"testing"
)

func TestPublicBootstrapHidesAlternativeLinksFromAnonymousVisitors(t *testing.T) {
	h := adminHarness(t)
	input := serviceInput("Visible service")
	input.Links = append(input.Links,
		LinkInput{Label: "lan", URL: "http://192.0.2.10:8080/private-lan"},
		LinkInput{Label: "wan", URL: "https://alternate.example.test/private-wan"},
	)
	service := h.service(input)
	hidden := serviceInput("Hidden service")
	hidden.IsVisible = false
	hidden.Links = append(hidden.Links, LinkInput{Label: "lan", URL: "http://192.0.2.20/hidden"})
	h.service(hidden)

	authenticated := readResponse[Bootstrap](t, h.request("GET", "/api/v1/public/bootstrap", nil, 200))
	if len(authenticated.Services) != 1 || len(authenticated.Services[0].Links) != 3 {
		t.Fatal("administrator lost alternative links or saw hidden services")
	}
	cookie, csrf := h.cookie, h.csrf
	h.cookie, h.csrf = nil, ""
	response := h.request("GET", "/api/v1/public/bootstrap", nil, 200)
	public := readResponse[Bootstrap](t, response)
	if len(public.Services) != 1 || len(public.Services[0].Links) != 1 || public.Services[0].Links[0].Label != "primary" {
		t.Fatal("anonymous bootstrap exposed alternative links")
	}
	for _, private := range []string{"private-lan", "private-wan", "192.0.2.10", "alternate.example.test", "Hidden service"} {
		if strings.Contains(response.Body.String(), private) {
			t.Fatal("anonymous bootstrap exposed a private link or hidden service")
		}
	}
	h.cookie = &http.Cookie{Name: "nexa_session", Value: strings.Repeat("X", 43)}
	invalid := h.request("GET", "/api/v1/public/bootstrap", nil, 200)
	if strings.Contains(invalid.Body.String(), "private-lan") || strings.Contains(invalid.Body.String(), "private-wan") {
		t.Fatal("an invalid session exposed alternative links")
	}
	h.cookie, h.csrf = cookie, csrf
	stored := readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+service.ID, nil, 200))
	if len(stored.Links) != 3 || len(h.export().Services[0].Links) != 3 {
		t.Fatal("public filtering changed saved links or backups")
	}
	settings := h.settings()
	settings.AccessMode = "private"
	h.request("PUT", "/api/v1/admin/settings", SettingsInput{SettingsFields: settings.SettingsFields, ExpectedRevision: settings.Revision}, 200)
	h.cookie, h.csrf = nil, ""
	h.request("GET", "/api/v1/public/bootstrap", nil, 401)
	h.cookie, h.csrf = cookie, csrf
	private := readResponse[Bootstrap](t, h.request("GET", "/api/v1/public/bootstrap", nil, 200))
	if len(private.Services) != 1 || len(private.Services[0].Links) != 3 {
		t.Fatal("private authenticated homepage lost alternative links")
	}
}
