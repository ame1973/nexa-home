package web

import (
	"bytes"
	"compress/gzip"
	"encoding/json"
	"image/png"
	"io"
	"net/http/httptest"
	"os"
	"regexp"
	"strings"
	"testing"
	"testing/fstest"
)

func fixture() fstest.MapFS {
	return fstest.MapFS{
		"dist/index.html":                             {Data: []byte(`<html><head><meta name="nexa-style-nonce" content="` + nonceMarker + `"><script src="/theme-init.js"></script></head><body>Application</body></html>`)},
		"dist/internal.json":                          {Data: []byte("never-public")},
		"dist/theme-init.js":                          {Data: []byte("window.themeReady=true;")},
		"dist/install-init.js":                        {Data: []byte("window.installReady=true;")},
		"dist/manifest.webmanifest":                   {Data: []byte(`{"name":"Nexa Home"}`)},
		"dist/apple-touch-icon.png":                   {Data: []byte("icon")},
		"dist/pwa-192.png":                            {Data: []byte("icon")},
		"dist/pwa-512.png":                            {Data: []byte("icon")},
		"dist/static/app-01234567.js":                 {Data: []byte("export const loaded=true;")},
		"dist/static/app-01234567.css":                {Data: []byte("body{color:white}")},
		"dist/service-catalog/jellyfin/logo.svg":      {Data: []byte(`<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>`)},
		"dist/service-catalog/jellyfin/logo.png":      {Data: []byte("bundled-logo")},
		"dist/service-catalog/jellyfin/metadata.json": {Data: []byte("private build metadata")},
		"dist/.env":                                   {Data: []byte("never-public")},
		"dist/static/app.js.map":                      {Data: []byte("never-public")},
	}
}
func TestNoncePolicyAndSPARoutes(t *testing.T) {
	h, err := newHandler(fixture())
	if err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile("../../apps/web/src/test/spa-routes.json")
	if err != nil {
		t.Fatal(err)
	}
	var routes []string
	if err := json.Unmarshal(data, &routes); err != nil || len(routes) == 0 {
		t.Fatalf("invalid SPA routes fixture: %v", err)
	}
	var previous string
	for _, name := range append(routes, "/missing-page", "/admin/health/extra") {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", name, nil))
		expected := 200
		if name == "/missing-page" || name == "/admin/health/extra" {
			expected = 404
		}
		if w.Code != expected {
			t.Fatalf("GET %s: %d", name, w.Code)
		}
		head := httptest.NewRecorder()
		h.ServeHTTP(head, httptest.NewRequest("HEAD", name, nil))
		if head.Code != expected || head.Body.Len() != 0 {
			t.Fatalf("HEAD %s: status %d, body length %d", name, head.Code, head.Body.Len())
		}
		match := regexp.MustCompile(`content="([A-Za-z0-9+/]{43}=)"`).FindStringSubmatch(w.Body.String())
		if len(match) != 2 || match[1] == previous {
			t.Fatal("missing or reused nonce", w.Body.String())
		}
		previous = match[1]
		policy := w.Header().Get("Content-Security-Policy")
		if !strings.Contains(policy, "default-src 'none';") || !strings.Contains(policy, "manifest-src 'self';") || !strings.Contains(policy, "script-src 'self';") || !strings.Contains(policy, "'nonce-"+previous+"'") || strings.Contains(policy, "'sha256-") || strings.Contains(policy, "unsafe-eval") || strings.Contains(policy, "style-src 'self' 'unsafe-inline'") || strings.Contains(policy, "worker-src") {
			t.Fatal("weakened CSP", policy)
		}
		if w.Header().Get("Cache-Control") != "no-store" || w.Header().Get("X-Content-Type-Options") != "nosniff" {
			t.Fatal(w.Header())
		}
	}
}
func TestStaticCachingMethodsAndNoPrivateFallback(t *testing.T) {
	h, err := newHandler(fixture())
	if err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("GET", "/static/app-01234567.js", nil))
	if w.Code != 200 || !strings.Contains(w.Header().Get("Cache-Control"), "immutable") || !strings.HasPrefix(w.Header().Get("Content-Type"), "text/javascript") {
		t.Fatal(w.Code, w.Header())
	}
	request := httptest.NewRequest("GET", "/static/app-01234567.js", nil)
	request.Header.Set("If-None-Match", w.Header().Get("ETag"))
	notModified := httptest.NewRecorder()
	h.ServeHTTP(notModified, request)
	if notModified.Code != 304 || notModified.Body.Len() != 0 {
		t.Fatal(notModified.Code)
	}
	for _, name := range []string{"/", "/admin/health", "/static/app-01234567.js", "/service-catalog/jellyfin/logo.svg", "/service-catalog/jellyfin/logo.png"} {
		head := httptest.NewRecorder()
		h.ServeHTTP(head, httptest.NewRequest("HEAD", name, nil))
		if head.Code != 200 || head.Body.Len() != 0 || head.Header().Get("Content-Length") == "" {
			t.Fatal("HEAD", name, head.Code, head.Header())
		}
	}
	logo := httptest.NewRecorder()
	h.ServeHTTP(logo, httptest.NewRequest("GET", "/service-catalog/jellyfin/logo.svg", nil))
	if logo.Code != 200 || logo.Header().Get("Content-Type") != "image/svg+xml" || !strings.Contains(logo.Body.String(), "<svg") || strings.Contains(logo.Header().Get("Cache-Control"), "immutable") {
		t.Fatal("logo delivery", logo.Code, logo.Header())
	}
	for _, name := range []string{"/static/missing.js", "/service-catalog/missing/logo.svg", "/service-catalog/jellyfin/page.html", "/service-catalog/jellyfin/metadata.json", "/api/v1/private", "/assets/private", "/readyz/missing", "/healthz/missing", "/static/../index.html"} {
		missing := httptest.NewRecorder()
		h.ServeHTTP(missing, httptest.NewRequest("GET", name, nil))
		if missing.Code != 404 || strings.Contains(missing.Body.String(), "Application") {
			t.Fatal("SPA leaked into reserved namespace", name)
		}
	}
	for _, name := range []string{"/.env", "/internal.json", "/static/app.js.map"} {
		hidden := httptest.NewRecorder()
		h.ServeHTTP(hidden, httptest.NewRequest("GET", name, nil))
		if hidden.Code != 404 || strings.Contains(hidden.Body.String(), "never-public") {
			t.Fatal("exposed non-public build file", name)
		}
	}
	theme := httptest.NewRecorder()
	h.ServeHTTP(theme, httptest.NewRequest("GET", "/theme-init.js", nil))
	if strings.Contains(theme.Header().Get("Cache-Control"), "immutable") {
		t.Fatal("unhashed theme script must revalidate")
	}
	method := httptest.NewRecorder()
	h.ServeHTTP(method, httptest.NewRequest("POST", "/", nil))
	if method.Code != 405 || method.Header().Get("Allow") != "GET, HEAD" {
		t.Fatal(method.Code)
	}
}
func TestInstallManifestAndIcons(t *testing.T) {
	h, err := New()
	if err != nil {
		t.Fatal(err)
	}
	manifest := httptest.NewRecorder()
	h.ServeHTTP(manifest, httptest.NewRequest("GET", "/manifest.webmanifest", nil))
	if manifest.Code != 200 || manifest.Header().Get("Content-Type") != "application/manifest+json" || strings.Contains(manifest.Header().Get("Cache-Control"), "immutable") {
		t.Fatal("manifest delivery", manifest.Code, manifest.Header())
	}
	var value struct {
		Name     string `json:"name"`
		StartURL string `json:"start_url"`
		Scope    string `json:"scope"`
		Display  string `json:"display"`
		Icons    []struct {
			Src   string `json:"src"`
			Sizes string `json:"sizes"`
			Type  string `json:"type"`
		} `json:"icons"`
	}
	if err := json.Unmarshal(manifest.Body.Bytes(), &value); err != nil || value.Name != "Nexa Home" || value.StartURL != "/" || value.Scope != "/" || value.Display != "standalone" || len(value.Icons) != 2 {
		t.Fatal("invalid manifest", err)
	}
	for i, icon := range value.Icons {
		expected := []struct {
			path, size string
			pixels     int
		}{{"/pwa-192.png", "192x192", 192}, {"/pwa-512.png", "512x512", 512}}[i]
		if icon.Src != expected.path || icon.Sizes != expected.size || icon.Type != "image/png" {
			t.Fatal("unexpected icon metadata")
		}
		response := httptest.NewRecorder()
		h.ServeHTTP(response, httptest.NewRequest("GET", icon.Src, nil))
		image, err := png.DecodeConfig(bytes.NewReader(response.Body.Bytes()))
		if err != nil || response.Code != 200 || response.Header().Get("Content-Type") != "image/png" || image.Width != expected.pixels || image.Height != expected.pixels {
			t.Fatal("invalid install icon", icon.Src, err)
		}
	}
	apple := httptest.NewRecorder()
	h.ServeHTTP(apple, httptest.NewRequest("GET", "/apple-touch-icon.png", nil))
	appleIcon, err := png.DecodeConfig(bytes.NewReader(apple.Body.Bytes()))
	if err != nil || apple.Code != 200 || apple.Header().Get("Content-Type") != "image/png" || appleIcon.Width != 180 || appleIcon.Height != 180 {
		t.Fatal("invalid Apple touch icon", err)
	}
	response := httptest.NewRecorder()
	h.ServeHTTP(response, httptest.NewRequest("GET", "/service-worker.js", nil))
	if response.Code != 404 {
		t.Fatal("unexpected service worker")
	}
}

func TestRejectsIncompleteOrUntrustedBuildMetadata(t *testing.T) {
	for _, name := range []string{"html", "theme", "install", "manifest", "apple", "icon192", "icon512"} {
		t.Run(name, func(t *testing.T) {
			source := fixture()
			switch name {
			case "html":
				source["dist/index.html"] = &fstest.MapFile{Data: []byte("missing nonce")}
			case "theme":
				delete(source, "dist/theme-init.js")
			case "install":
				delete(source, "dist/install-init.js")
			case "manifest":
				delete(source, "dist/manifest.webmanifest")
			case "apple":
				delete(source, "dist/apple-touch-icon.png")
			case "icon192":
				delete(source, "dist/pwa-192.png")
			case "icon512":
				delete(source, "dist/pwa-512.png")
			}
			if _, err := newHandler(source); err == nil {
				t.Fatal("accepted incomplete build")
			}
		})
	}
	if _, err := New(); err != nil {
		t.Fatal("actual compiled frontend", err)
	}
}

func TestPrecompressedAssets(t *testing.T) {
	h, err := New()
	if err != nil {
		t.Fatal(err)
	}
	request := func(encoding, tag string) *httptest.ResponseRecorder {
		r := httptest.NewRequest("GET", "/theme-init.js", nil)
		r.Header.Set("Accept-Encoding", encoding)
		r.Header.Set("If-None-Match", tag)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	plain := request("*, gzip;q=0", "")
	compressed := request("br, GZip; q=0.8", plain.Header().Get("ETag"))
	if plain.Header().Get("Content-Encoding") != "" || plain.Header().Get("Vary") != "Accept-Encoding" || compressed.Code != 200 || compressed.Header().Get("Content-Encoding") != "gzip" {
		t.Fatal(plain.Header(), compressed.Header())
	}
	reader, err := gzip.NewReader(compressed.Body)
	if err != nil {
		t.Fatal(err)
	}
	defer reader.Close()
	data, err := io.ReadAll(reader)
	if err != nil || !bytes.Equal(plain.Body.Bytes(), data) {
		t.Fatal("invalid compressed representation", err)
	}
	if request("gzip", compressed.Header().Get("ETag")).Code != 304 {
		t.Fatal("compressed ETag did not revalidate")
	}
}
