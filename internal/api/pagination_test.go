package api

import (
	"context"
	"database/sql"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"nexa-home/internal/auth"
	"nexa-home/internal/db"
	"nexa-home/internal/repository"
)

func populatePaginationFixture(tb testing.TB, database *sql.DB, count int) {
	tb.Helper()
	ctx := context.Background()
	tx, err := database.BeginTx(ctx, nil)
	if err != nil {
		tb.Fatal(err)
	}
	defer tx.Rollback()
	const category = "00000000-0000-4000-8000-000000000001"
	const tag1 = "00000000-0000-4000-8000-000000000002"
	const tag2 = "00000000-0000-4000-8000-000000000003"
	const stamp = "2026-01-01T00:00:00Z"
	statements := []struct {
		query string
		args  []any
	}{
		{`INSERT INTO categories(id,name,created_at,updated_at) VALUES(?,?,?,?)`, []any{category, "Category", stamp, stamp}},
		{`INSERT INTO tags(id,name,created_at) VALUES(?,?,?)`, []any{tag1, "First", stamp}},
		{`INSERT INTO tags(id,name,created_at) VALUES(?,?,?)`, []any{tag2, "Second", stamp}},
	}
	for _, statement := range statements {
		if _, err := tx.ExecContext(ctx, statement.query, statement.args...); err != nil {
			tb.Fatal(err)
		}
	}
	for i := 0; i < count; i++ {
		id := fmt.Sprintf("00000000-0000-4000-8000-%012x", 10000+i)
		primary := fmt.Sprintf("00000000-0000-4000-8000-%012x", 100000+i)
		lan := fmt.Sprintf("00000000-0000-4000-8000-%012x", 200000+i)
		if _, err := tx.ExecContext(ctx, `INSERT INTO services(id,name,category_id,icon_kind,is_visible,position,created_at,updated_at) VALUES(?,?,?,'lucide',?,?,?,?)`, id, fmt.Sprintf("Service %04d", i), category, i%3 != 0, i%31, stamp, stamp); err != nil {
			tb.Fatal(err)
		}
		if _, err := tx.ExecContext(ctx, `INSERT INTO service_links(id,service_id,label,url,position) VALUES(?,?,'primary','https://service.example.test',0)`, primary, id); err != nil {
			tb.Fatal(err)
		}
		if _, err := tx.ExecContext(ctx, `INSERT INTO service_tags(service_id,tag_id) VALUES(?,?)`, id, tag1); err != nil {
			tb.Fatal(err)
		}
		if i%2 == 0 {
			if _, err := tx.ExecContext(ctx, `INSERT INTO service_links(id,service_id,label,url,position) VALUES(?,?,'lan','http://127.0.0.1',1)`, lan, id); err != nil {
				tb.Fatal(err)
			}
			if _, err := tx.ExecContext(ctx, `INSERT INTO service_tags(service_id,tag_id) VALUES(?,?)`, id, tag2); err != nil {
				tb.Fatal(err)
			}
			if _, err := tx.ExecContext(ctx, `INSERT INTO service_health_checks(service_id,url,interval_seconds) VALUES(?,'http://127.0.0.1/health',60)`, id); err != nil {
				tb.Fatal(err)
			}
		}
	}
	if err := tx.Commit(); err != nil {
		tb.Fatal(err)
	}
}

func TestPaginationMatchesCompleteServiceSnapshot(t *testing.T) {
	h := adminHarness(t)
	empty := readResponse[ServicePage](t, h.request(http.MethodGet, "/api/v1/admin/services?page=1&pageSize=200&q=%20", nil, http.StatusOK))
	if empty.Total != 0 || empty.Items == nil || len(empty.Items) != 0 {
		t.Fatal("empty catalog returned an invalid page")
	}
	populatePaginationFixture(t, h.database, 205)
	var all []Service
	if err := h.server.withTx(context.Background(), func(tx *sql.Tx) error {
		var err error
		all, err = readServices(context.Background(), tx, "")
		return err
	}); err != nil {
		t.Fatal(err)
	}
	for _, size := range []int{1, 50, 200} {
		for page := 1; page <= (len(all)+size-1)/size+1; page++ {
			path := fmt.Sprintf("/api/v1/admin/services?page=%d&pageSize=%d", page, size)
			result := readResponse[ServicePage](t, h.request(http.MethodGet, path, nil, http.StatusOK))
			start := min((page-1)*size, len(all))
			end := min(start+size, len(all))
			if result.Total != len(all) || result.Page != page || result.PageSize != size || !reflect.DeepEqual(result.Items, all[start:end]) {
				t.Fatalf("page %d size %d did not match the complete ordered snapshot", page, size)
			}
		}
	}
	whitespace := readResponse[ServicePage](t, h.request(http.MethodGet, "/api/v1/admin/services?page=1&pageSize=200&q=%20%20", nil, http.StatusOK))
	if whitespace.Total != len(all) || !reflect.DeepEqual(whitespace.Items, all[:200]) {
		t.Fatal("whitespace-only search did not match the unfiltered page")
	}
	pastEnd := readResponse[ServicePage](t, h.request(http.MethodGet, "/api/v1/admin/services?page=9223372036854775807&q=Service", nil, http.StatusOK))
	if pastEnd.Total != len(all) || pastEnd.Items == nil || len(pastEnd.Items) != 0 {
		t.Fatal("filtered extreme page returned invalid results")
	}
}

// BenchmarkAdminServicesAllPages measures the handler and SQLite work without HTTP transport or authentication.
func BenchmarkAdminServicesAllPages(b *testing.B) {
	ctx := context.Background()
	database, err := db.Open(ctx, b.TempDir())
	if err != nil {
		b.Fatal(err)
	}
	defer database.Close()
	populatePaginationFixture(b, database, 5000)
	server := &Server{database: database}
	requests := make([]*http.Request, 25)
	for page := range requests {
		requests[page] = httptest.NewRequest(http.MethodGet, fmt.Sprintf("/api/v1/admin/services?page=%d&pageSize=200", page+1), nil)
	}
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		for _, request := range requests {
			response := httptest.NewRecorder()
			if err := server.listServices(response, request, auth.Session{}); err != nil {
				b.Fatal(err)
			}
			if response.Code != http.StatusOK {
				b.Fatalf("unexpected response status: %d", response.Code)
			}
		}
	}
}

func TestFilteredServicePageAndOrder(t *testing.T) {
	h := adminHarness(t)
	group := h.category("Media", true)
	tag := h.tag("Home")
	var ids []string
	for i, name := range []string{"NAS 10", "NAS 2", "NAS 3"} {
		input := serviceInput(name)
		input.CategoryID = &group.ID
		input.IsVisible = i != 2
		input.TagIDs = []string{tag.ID}
		ids = append(ids, h.service(input).ID)
	}
	const path = "/api/v1/admin/services"
	scope := readResponse[[]string](t, h.request("GET", path+"/reorder?category="+group.ID, nil, 200))
	if !reflect.DeepEqual(scope, ids) {
		t.Fatal(scope)
	}
	page := readResponse[ServicePage](t, h.request("GET", path+"?page=2&pageSize=1&sort=manual", nil, 200))
	if page.PreviousID != ids[0] || page.NextID != ids[2] || page.Items[0].ID != ids[1] {
		t.Fatal(page)
	}
	page = readResponse[ServicePage](t, h.request("GET", path+"?sort=asc&locale=en&visibility=visible&q=nas+home&tag="+tag.ID+"&category="+group.ID, nil, 200))
	if page.Total != 2 || page.Items[0].ID != ids[1] {
		t.Fatal(page)
	}
	for _, q := range []string{"sort=wrong", "category=bad", "tag=bad", "visibility=yes"} {
		h.request("GET", path+"?"+q, nil, 400)
	}
}

func BenchmarkHomepageServices(b *testing.B) {
	ctx := context.Background()
	database, err := db.Open(ctx, b.TempDir())
	if err != nil {
		b.Fatal(err)
	}
	defer database.Close()
	populatePaginationFixture(b, database, 5000)
	s := &Server{database: database}
	for _, hidden := range []bool{false, true} {
		if hidden {
			if _, err := database.ExecContext(ctx, "UPDATE services SET is_visible=0"); err != nil {
				b.Fatal(err)
			}
		}
		for _, authenticated := range []bool{false, true} {
			b.Run(fmt.Sprintf("hidden=%t/admin=%t", hidden, authenticated), func(b *testing.B) {
				b.ReportAllocs()
				for b.Loop() {
					if err := s.withTx(ctx, func(tx *sql.Tx) error {
						items, e := repository.Homepage(ctx, tx, authenticated)
						if e == nil && (hidden && len(items) != 0 || !hidden && len(items) != 3333) {
							b.Fatal(len(items))
						}
						return e
					}); err != nil {
						b.Fatal(err)
					}
				}
			})
		}
	}
}

func BenchmarkAdminSearch(b *testing.B) {
	ctx := context.Background()
	database, err := db.Open(ctx, b.TempDir())
	if err != nil {
		b.Fatal(err)
	}
	defer database.Close()
	populatePaginationFixture(b, database, 5000)
	s := &Server{database: database}
	for _, q := range []string{"service+first", "4999"} {
		b.Run(q, func(b *testing.B) {
			r := httptest.NewRequest("GET", "/api/v1/admin/services?page=1&pageSize=50&sort=manual&q="+q, nil)
			b.ReportAllocs()
			for b.Loop() {
				if err := s.listServices(httptest.NewRecorder(), r, auth.Session{}); err != nil {
					b.Fatal(err)
				}
			}
		})
	}
}
