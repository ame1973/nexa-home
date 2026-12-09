package api

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"nexa-home/internal/db"

	"github.com/google/uuid"
)

func csvFixture(t *testing.T, rows ...[]string) string {
	t.Helper()
	var out strings.Builder
	writer := csv.NewWriter(&out)
	writer.UseCRLF = true
	for _, row := range rows {
		if err := writer.Write(row); err != nil {
			t.Fatal(err)
		}
	}
	writer.Flush()
	if err := writer.Error(); err != nil {
		t.Fatal(err)
	}
	return string(rune(0xfeff)) + out.String()
}

func previewCSV(t *testing.T, h *harness, raw string) serviceCSVPreview {
	t.Helper()
	return readResponse[serviceCSVPreview](t, h.request("POST", "/api/v1/admin/services/import/preview", map[string]string{"csv": raw}, 200))
}

func FuzzServiceCSV(f *testing.F) {
	for _, seed := range []string{
		"name,url\nNAS,https://example.test/\n",
		"name,url,category,tags\r\n\"NAS, photos\",http://nas.test/,Media,Family;Photos\r\n",
		"name,url\n\"unclosed",
	} {
		f.Add(seed)
	}
	f.Fuzz(func(t *testing.T, raw string) {
		rows, err := parseServiceCSV(raw)
		if err != nil {
			return
		}
		if len(rows) == 0 || len(rows) > MaxServices {
			t.Fatal("accepted CSV has an invalid row count")
		}
		for _, row := range rows {
			if row.Line < 2 || len(row.Tags) > 20 || (row.Status != "ready" && row.Status != "invalid") {
				t.Fatal("accepted CSV has an invalid row")
			}
		}
	})
}

func TestServiceCSVPreviewCommitAndPrivacy(t *testing.T) {
	var contacts atomic.Int32
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { contacts.Add(1); w.WriteHeader(204) }))
	defer target.Close()
	h, before := backupFixture(t)
	existing := before.Services[0].Links[0].URL
	raw := csvFixture(t,
		[]string{"name", "url", "category", "tags"},
		[]string{"Photos, Local", target.URL + "/one", "MEDIA", "HOME;Family"},
		[]string{"Work", target.URL + "/two", "Projects", "Family;Work"},
		[]string{"Already present", existing, "", ""},
		[]string{"Repeated", target.URL + "/one", "", ""},
		[]string{"Unsafe", "javascript:alert(1)", "", ""},
		[]string{"Bad tags", target.URL + "/three", "", "Straße;STRASSE"},
		[]string{"Missing fields"},
	)
	preview := previewCSV(t, h, raw)
	if preview.Ready != 2 || preview.Duplicates != 2 || preview.Invalid != 3 || preview.LimitExceeded || len(preview.Rows) != 7 {
		t.Fatalf("unexpected preview counts: ready=%d duplicate=%d invalid=%d", preview.Ready, preview.Duplicates, preview.Invalid)
	}
	if preview.Rows[0].Name != "Photos, Local" || preview.Rows[0].Line != 2 || preview.Rows[4].ErrorCode != "url" || preview.Rows[5].ErrorCode != "tags" || preview.Rows[6].ErrorCode != "fields" {
		t.Fatal("preview lost quoted values, line numbers or validation errors")
	}
	sameConfiguration(t, before, h.export())
	if contacts.Load() != 0 {
		t.Fatal("preview contacted an imported URL")
	}
	response := h.request("POST", "/api/v1/admin/services/import/commit", map[string]string{"csv": raw, "fingerprint": preview.Fingerprint}, 200)
	if readResponse[map[string]int](t, response)["imported"] != 2 {
		t.Fatal("unexpected imported count")
	}
	after := h.export()
	if len(after.Services) != len(before.Services)+2 || len(after.Categories) != len(before.Categories)+1 || len(after.Tags) != len(before.Tags)+2 {
		t.Fatal("import did not create the expected services, categories and tags")
	}
	var found int
	for _, service := range after.Services {
		if service.Name == "Photos, Local" || service.Name == "Work" {
			found++
			if service.IsVisible || service.HealthCheck != nil || service.IconKind != "lucide" || service.IconValue != "app-window" || len(service.TagIDs) != 2 || len(service.Links) != 1 {
				t.Fatal("imported service did not use safe defaults")
			}
		}
	}
	if found != 2 || contacts.Load() != 0 {
		t.Fatal("import omitted services or contacted an imported URL")
	}
	var auditCount int
	if err := h.database.QueryRow("SELECT COUNT(*) FROM audit_log WHERE action='service.import'").Scan(&auditCount); err != nil || auditCount != 1 {
		t.Fatal("import audit was not recorded atomically")
	}
	h.request("POST", "/api/v1/admin/services/import/commit", map[string]string{"csv": raw, "fingerprint": preview.Fingerprint}, 409)
	h.cookie, h.csrf = nil, ""
	public := h.request("GET", "/api/v1/public/bootstrap", nil, 200).Body.String()
	if strings.Contains(public, "Photos, Local") || strings.Contains(public, target.URL) {
		t.Fatal("hidden imported services were exposed publicly")
	}
	h.request("POST", "/api/v1/admin/services/import/preview", map[string]string{"csv": raw}, 401)
}

func TestServiceCSVStalePreviewAndAtomicRollback(t *testing.T) {
	h := adminHarness(t)
	raw := csvFixture(t, []string{"name", "url", "category", "tags"}, []string{"Imported", "https://example.test/", "New category", "New tag"})
	stale := previewCSV(t, h, raw)
	h.tag("Concurrent tag")
	before := h.export()
	h.request("POST", "/api/v1/admin/services/import/commit", map[string]string{"csv": raw, "fingerprint": stale.Fingerprint}, 409)
	sameConfiguration(t, before, h.export())
	fresh := previewCSV(t, h, raw)
	if _, err := h.database.Exec(`CREATE TRIGGER reject_csv_link BEFORE INSERT ON service_links BEGIN SELECT RAISE(ABORT,'synthetic failure'); END`); err != nil {
		t.Fatal(err)
	}
	h.request("POST", "/api/v1/admin/services/import/commit", map[string]string{"csv": raw, "fingerprint": fresh.Fingerprint}, 409)
	if _, err := h.database.Exec("DROP TRIGGER reject_csv_link"); err != nil {
		t.Fatal(err)
	}
	sameConfiguration(t, before, h.export())
	var count int
	if err := h.database.QueryRow("SELECT COUNT(*) FROM audit_log WHERE action='service.import'").Scan(&count); err != nil || count != 0 {
		t.Fatal("failed import wrote an audit entry")
	}
}

func TestServiceCSVValidationAndLimits(t *testing.T) {
	for _, raw := range []string{
		"name,url\n",
		"name,name,url\na,b,https://example.test",
		"name,url,unexpected\na,https://example.test,x",
		"name,url\n\"broken,https://example.test",
		"name,url\n" + string([]byte{0xff}) + ",https://example.test",
	} {
		if _, err := parseServiceCSV(raw); err == nil {
			t.Fatal("invalid CSV was accepted")
		}
	}
	if _, err := parseServiceCSV("name,url\n" + strings.Repeat("x,https://example.test\n", MaxServices+1)); err == nil {
		t.Fatal("CSV row cap was not enforced")
	}
	h := adminHarness(t)
	tooLarge := strings.Repeat("é", maxServiceCSVBytes/2+1)
	h.request("POST", "/api/v1/admin/services/import/preview", map[string]string{"csv": tooLarge}, 413)
	h.request("POST", "/api/v1/admin/services/import/preview", map[string]string{"csv": strings.Repeat("x", maxServiceCSVBytes+1)}, 413)
	category := h.category("Full positions", true)
	if _, err := h.database.Exec("UPDATE categories SET position=? WHERE id=?", MaxPosition, category.ID); err != nil {
		t.Fatal(err)
	}
	raw := csvFixture(t, []string{"name", "url", "category"}, []string{"New", "https://example.test/new", "New category"})
	preview := previewCSV(t, h, raw)
	if !preview.LimitExceeded {
		t.Fatal("category position overflow was not reported")
	}
	before := h.export()
	h.request("POST", "/api/v1/admin/services/import/commit", map[string]string{"csv": raw, "fingerprint": preview.Fingerprint}, 409)
	sameConfiguration(t, before, h.export())

	request := httptest.NewRequest("POST", origin+"/api/v1/admin/services/import/preview", strings.NewReader(`{"csv":"name,url\\na,https://example.test"}`))
	request.AddCookie(h.cookie)
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Origin", origin)
	response := httptest.NewRecorder()
	h.server.ServeHTTP(response, request)
	if response.Code != http.StatusForbidden {
		t.Fatal("preview accepted a missing CSRF token")
	}
	request = httptest.NewRequest("POST", origin+"/api/v1/admin/services/import/commit", strings.NewReader(`{}`))
	request.AddCookie(h.cookie)
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Origin", "https://untrusted.example")
	request.Header.Set("X-CSRF-Token", h.csrf)
	response = httptest.NewRecorder()
	h.server.ServeHTTP(response, request)
	if response.Code != http.StatusForbidden {
		t.Fatal("commit accepted a foreign origin")
	}
	h.cookie, h.csrf = nil, ""
	h.request("POST", "/api/v1/admin/services/import/commit", map[string]string{"csv": raw, "fingerprint": preview.Fingerprint}, 401)
}

func TestServiceCSVConcurrentCommitAppliesOnlyOnce(t *testing.T) {
	h := adminHarness(t)
	raw := "name,url\nConcurrent,https://example.test/concurrent\n"
	preview := previewCSV(t, h, raw)
	body, err := json.Marshal(map[string]string{"csv": raw, "fingerprint": preview.Fingerprint})
	if err != nil {
		t.Fatal(err)
	}
	results := make(chan int, 2)
	for range 2 {
		go func() {
			request := httptest.NewRequest("POST", origin+"/api/v1/admin/services/import/commit", strings.NewReader(string(body)))
			request.AddCookie(h.cookie)
			request.Header.Set("Origin", origin)
			request.Header.Set("Content-Type", "application/json")
			request.Header.Set("X-CSRF-Token", h.csrf)
			response := httptest.NewRecorder()
			h.server.ServeHTTP(response, request)
			results <- response.Code
		}()
	}
	first, second := <-results, <-results
	if !((first == 200 && second == 409) || (first == 409 && second == 200)) {
		t.Fatalf("concurrent imports returned %d and %d", first, second)
	}
	var count int
	if err := h.database.QueryRow("SELECT COUNT(*) FROM services").Scan(&count); err != nil || count != 1 {
		t.Fatal("concurrent import duplicated or lost a service")
	}
}

func TestServiceCSVImportsMaximumCatalogWithoutPartialWrites(t *testing.T) {
	h := adminHarness(t)
	var raw strings.Builder
	raw.WriteString("name,url,category,tags\n")
	for i := 0; i < MaxServices; i++ {
		fmt.Fprintf(&raw, "Service %d,https://example.test/%d,Group,Shared\n", i, i)
	}
	preview := previewCSV(t, h, raw.String())
	if preview.Ready != MaxServices || preview.LimitExceeded || preview.Invalid != 0 || preview.Duplicates != 0 {
		t.Fatal("maximum catalog preview was not accepted")
	}
	result := readResponse[map[string]int](t, h.request("POST", "/api/v1/admin/services/import/commit", map[string]string{"csv": raw.String(), "fingerprint": preview.Fingerprint}, 200))
	if result["imported"] != MaxServices {
		t.Fatal("maximum catalog import was incomplete")
	}
	extra := "name,url\nExtra,https://example.test/extra\n"
	limited := previewCSV(t, h, extra)
	if !limited.LimitExceeded {
		t.Fatal("service count limit was not reported")
	}
	h.request("POST", "/api/v1/admin/services/import/commit", map[string]string{"csv": extra, "fingerprint": limited.Fingerprint}, 409)
	var services, categories, tags int
	if err := h.database.QueryRow("SELECT COUNT(*) FROM services").Scan(&services); err != nil {
		t.Fatal(err)
	}
	if err := h.database.QueryRow("SELECT COUNT(*) FROM categories").Scan(&categories); err != nil {
		t.Fatal(err)
	}
	if err := h.database.QueryRow("SELECT COUNT(*) FROM tags").Scan(&tags); err != nil || services != MaxServices || categories != 1 || tags != 1 {
		t.Fatal("maximum catalog import was not atomic")
	}
}

func TestServiceCSVBudgetRollback(t *testing.T) {
	h := adminHarness(t)
	ctx := context.Background()
	err := h.server.withTx(ctx, func(tx *sql.Tx) error {
		lastID := ""
		for i := 0; i < 12; i++ {
			id := uuid.NewString()
			hash := fmt.Sprintf("%x", sha256.Sum256([]byte(fmt.Sprintf("csv-budget-%d", i))))
			size := 1 << 20
			if i == 11 {
				size, lastID = 1, id
			}
			if _, err := tx.Exec(`INSERT INTO icon_assets(id,kind,mime_type,sha256,relative_path,byte_size,created_at) VALUES(?,'png','image/png',?,?,?,?)`, id, hash, hash[:2]+"/"+hash+".png", size, db.Timestamp(time.Now())); err != nil {
				return err
			}
		}
		value, icons, background, err := configuration(ctx, tx)
		if err != nil {
			return err
		}
		size, err := storedPortableSize(value, icons, background)
		if err != nil {
			return err
		}
		lastSize := 1 + ((MaxBackupBytes-size-64)/4)*3
		if lastSize < 1 || lastSize > 1<<20 {
			return fmt.Errorf("invalid synthetic asset size")
		}
		_, err = tx.Exec("UPDATE icon_assets SET byte_size=? WHERE id=?", lastSize, lastID)
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	raw := csvFixture(t, []string{"name", "url"}, []string{"New", "https://example.test/new"})
	preview := previewCSV(t, h, raw)
	response := h.request("POST", "/api/v1/admin/services/import/commit", map[string]string{"csv": raw, "fingerprint": preview.Fingerprint}, 409)
	result := readResponse[struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}](t, response)
	if result.Error.Code != "LIMIT_EXCEEDED" {
		t.Fatal("import did not fail on the portable backup budget")
	}
	var services, audits int
	if err := h.database.QueryRow("SELECT COUNT(*) FROM services").Scan(&services); err != nil {
		t.Fatal(err)
	}
	if err := h.database.QueryRow("SELECT COUNT(*) FROM audit_log WHERE action='service.import'").Scan(&audits); err != nil || services != 0 || audits != 0 {
		t.Fatal("portable budget failure did not roll back the import")
	}
}
