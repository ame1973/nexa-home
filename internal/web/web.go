// Package web embeds and serves the compiled, same-origin browser application.
package web

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"embed"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"io/fs"
	"net/http"
	"path"
	"strconv"
	"strings"
	"time"

	"nexa-home/internal/security"
)

// Run npm run build:web before compiling the executable.
//
//go:embed all:dist
var files embed.FS

const nonceMarker = "__NEXA_STYLE_NONCE__"

type representation struct {
	data []byte
	etag string
}

func variant(data []byte) representation {
	hash := sha256.Sum256(data)
	return representation{data, `"` + hex.EncodeToString(hash[:]) + `"`}
}

type resource struct {
	plain, compressed representation
	contentType       string
}
type Handler struct {
	index     []byte
	resources map[string]resource
}

func New() (*Handler, error) { return newHandler(files) }
func newHandler(source fs.FS) (*Handler, error) {
	index, err := fs.ReadFile(source, "dist/index.html")
	if err != nil {
		return nil, err
	}
	if bytes.Count(index, []byte(nonceMarker)) != 1 {
		return nil, errors.New("compiled HTML must contain exactly one style nonce marker")
	}
	h := &Handler{index: index, resources: make(map[string]resource)}
	err = fs.WalkDir(source, "dist", func(name string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.IsDir() {
			return nil
		}
		name = strings.TrimPrefix(name, "dist/")
		if strings.HasPrefix(name, "service-catalog/") && !serviceCatalogLogoPath(name) {
			return nil
		}
		switch name {
		case "theme-init.js", "install-init.js", "favicon.svg", "manifest.webmanifest", "apple-touch-icon.png", "pwa-192.png", "pwa-512.png":
		default:
			if !(strings.HasPrefix(name, "static/") && (path.Ext(name) == ".js" || path.Ext(name) == ".css")) &&
				!serviceCatalogLogoPath(name) {
				return nil
			}
		}
		data, err := fs.ReadFile(source, "dist/"+name)
		if err != nil {
			return err
		}
		mime := "text/javascript; charset=utf-8"
		if path.Ext(name) == ".css" {
			mime = "text/css; charset=utf-8"
		}
		if path.Ext(name) == ".svg" {
			mime = "image/svg+xml"
		}
		if path.Ext(name) == ".png" {
			mime = "image/png"
		}
		if path.Ext(name) == ".webmanifest" {
			mime = "application/manifest+json"
		}
		file := resource{plain: variant(data), contentType: mime}
		if path.Ext(name) == ".js" || path.Ext(name) == ".css" {
			compressed, err := fs.ReadFile(source, "dist/"+name+".gz")
			if err == nil {
				file.compressed = variant(compressed)
			} else if !errors.Is(err, fs.ErrNotExist) {
				return err
			}
		}
		h.resources["/"+name] = file
		return nil
	})
	if err != nil {
		return nil, err
	}
	for _, name := range []string{"/theme-init.js", "/install-init.js", "/manifest.webmanifest", "/apple-touch-icon.png", "/pwa-192.png", "/pwa-512.png"} {
		if _, ok := h.resources[name]; !ok {
			return nil, errors.New("compiled application resource is missing: " + name)
		}
	}
	return h, nil
}

func serviceCatalogLogoPath(name string) bool {
	parts := strings.Split(name, "/")
	if len(parts) != 3 || parts[0] != "service-catalog" || (parts[2] != "logo.svg" && parts[2] != "logo.png") {
		return false
	}
	if parts[1] == "" || strings.HasPrefix(parts[1], "-") || strings.HasSuffix(parts[1], "-") {
		return false
	}
	for _, char := range parts[1] {
		if !((char >= 'a' && char <= 'z') || (char >= '0' && char <= '9') || char == '-') {
			return false
		}
	}
	return true
}

// Explicit gzip preferences take precedence over a wildcard.
func acceptsGzip(header []string) bool {
	wildcard := false
	for _, line := range header {
		for _, item := range strings.Split(line, ",") {
			coding, params, hasParams := strings.Cut(item, ";")
			enabled := true
			if hasParams {
				key, value, _ := strings.Cut(params, "=")
				q, err := strconv.ParseFloat(strings.TrimSpace(value), 64)
				enabled = strings.EqualFold(strings.TrimSpace(key), "q") && err == nil && q > 0 && q <= 1
			}
			switch strings.ToLower(strings.TrimSpace(coding)) {
			case "gzip":
				return enabled
			case "*":
				wildcard = enabled
			}
		}
	}
	return wildcard
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	security.Headers(w)
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.Header().Set("Allow", "GET, HEAD")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	name := strings.TrimPrefix(r.URL.Path, "/")
	if name != "" && !fs.ValidPath(name) {
		http.NotFound(w, r)
		return
	}
	if file, ok := h.resources[r.URL.Path]; ok {
		r.Pattern = "GET /{static-file}"
		w.Header().Set("Content-Type", file.contentType)
		body := file.plain
		if file.compressed.data != nil {
			w.Header().Add("Vary", "Accept-Encoding")
			if acceptsGzip(r.Header.Values("Accept-Encoding")) && r.Header.Get("Range") == "" {
				body = file.compressed
				w.Header().Set("Content-Encoding", "gzip")
				w.Header().Set("Content-Length", strconv.Itoa(len(body.data)))
			}
		}
		w.Header().Set("ETag", body.etag)
		cache := "public, max-age=0, must-revalidate"
		if strings.HasPrefix(name, "static/") {
			cache = "public, max-age=31536000, immutable"
		}
		w.Header().Set("Cache-Control", cache)
		http.ServeContent(w, r, path.Base(name), time.Time{}, bytes.NewReader(body.data))
		return
	}
	first, _, _ := strings.Cut(name, "/")
	if first == "api" || first == "assets" || first == "static" || first == "service-catalog" || first == "healthz" || first == "readyz" {
		r.Pattern = "GET /{missing-file}"
		http.NotFound(w, r)
		return
	}
	var random [32]byte
	_, _ = rand.Read(random[:])
	nonce := base64.StdEncoding.EncodeToString(random[:])
	policy := strings.Replace(w.Header().Get("Content-Security-Policy"), "style-src 'self';", "style-src 'self' 'nonce-"+nonce+"';", 1)
	w.Header().Set("Content-Security-Policy", policy)
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	body := bytes.ReplaceAll(h.index, []byte(nonceMarker), []byte(nonce))
	w.Header().Set("Content-Length", strconv.Itoa(len(body)))
	status := http.StatusOK
	r.Pattern = "GET /{page}"
	if !spaRoute(r.URL.Path) {
		status = http.StatusNotFound
		r.Pattern = "GET /{not-found}"
	}
	w.WriteHeader(status)
	if r.Method == http.MethodGet {
		_, _ = w.Write(body)
	}
}

func spaRoute(name string) bool {
	switch name {
	case "/", "/login", "/setup", "/admin", "/admin/categories", "/admin/tags", "/admin/appearance", "/admin/security", "/admin/backup", "/admin/health", "/admin/notifications":
		return true
	}
	if !strings.HasPrefix(name, "/admin/services/") || strings.HasSuffix(name, "/") {
		return false
	}
	if strings.Count(name, "/") == 3 {
		return true
	}
	return strings.Count(name, "/") == 4 && strings.HasSuffix(name, "/duplicate") && strings.TrimSuffix(strings.TrimPrefix(name, "/admin/services/"), "/duplicate") != ""
}
