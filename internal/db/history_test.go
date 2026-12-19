package db

import (
	"context"
	"database/sql"
	"fmt"
	"net/url"
	"path/filepath"
	"testing"

	migrations "nexa-home/db"
)

func TestHistoryMigrationPreservesVersionFourAndSnapshot(t *testing.T) {
	directory, legacy := legacyThemeDatabase(t)
	for _, name := range []string{"002_themes.sql", "003_service_health.sql", "004_appearance.sql"} {
		schema, err := migrations.Files.ReadFile(name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := legacy.Exec(string(schema)); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := legacy.Exec(`INSERT INTO services(id,name,icon_kind,created_at,updated_at) VALUES('service','Existing','lucide','stamp','stamp')`); err != nil {
		t.Fatal(err)
	}
	legacy.Close()
	database, err := Open(context.Background(), directory)
	if err != nil {
		t.Fatal(err)
	}
	defer database.Close()
	var columns string
	if err := database.QueryRow("SELECT group_concat(name, ',') FROM pragma_index_info('idx_services_position')").Scan(&columns); err != nil || columns != "position,id" {
		t.Fatal("missing global service order index", columns, err)
	}
	var services, sessions, events int
	if err := database.QueryRow(`SELECT (SELECT COUNT(*) FROM services),(SELECT COUNT(*) FROM admin_sessions),(SELECT COUNT(*) FROM service_health_events)`).Scan(&services, &sessions, &events); err != nil || services != 1 || sessions != 1 || events != 0 {
		t.Fatal("history migration changed existing data", err)
	}
	for _, statement := range []string{
		`INSERT INTO service_health_events(service_id,status,occurred_at) VALUES('service','invalid','stamp')`,
		`INSERT INTO service_health_events(service_id,status,reason,occurred_at) VALUES('service','down','private-error','stamp')`,
		`INSERT INTO service_health_events(service_id,status,http_status,occurred_at) VALUES('service','down',1000,'stamp')`,
	} {
		if _, err := database.Exec(statement); err == nil {
			t.Fatal("invalid history accepted")
		}
	}
	if _, err := database.Exec(`INSERT INTO service_health_events(service_id,status,occurred_at) VALUES('service','up','stamp'); DELETE FROM services WHERE id='service'`); err != nil {
		t.Fatal(err)
	}
	if err := database.QueryRow("SELECT COUNT(*) FROM service_health_events").Scan(&events); err != nil || events != 0 {
		t.Fatal("history was not deleted with its service", err)
	}
	uri := url.URL{Scheme: "file", Path: filepath.Join(directory, fmt.Sprintf("nexa.pre-migration-v4-to-v%d.db", Version)), RawQuery: "mode=ro"}
	snapshot, err := sql.Open("sqlite", uri.String())
	if err != nil {
		t.Fatal(err)
	}
	defer snapshot.Close()
	var version int
	if err := snapshot.QueryRow("SELECT MAX(version),(SELECT COUNT(*) FROM admin_sessions) FROM schema_migrations").Scan(&version, &sessions); err != nil || version != 4 || sessions != 1 {
		t.Fatal("pre-migration snapshot lost the original schema or session", err)
	}
}
