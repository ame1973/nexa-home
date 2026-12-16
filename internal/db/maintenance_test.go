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

func TestMaintenanceMigrationFromFivePreservesDataAndSnapshot(t *testing.T) {
	directory, legacy := legacyThemeDatabase(t)
	for _, name := range []string{"002_themes.sql", "003_service_health.sql", "004_appearance.sql", "005_health_history.sql"} {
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
	var services, sessions, windows int
	if err := database.QueryRow(`SELECT (SELECT COUNT(*) FROM services),(SELECT COUNT(*) FROM admin_sessions),(SELECT COUNT(*) FROM service_notification_maintenance)`).Scan(&services, &sessions, &windows); err != nil || services != 1 || sessions != 1 || windows != 0 {
		t.Fatal("maintenance migration changed existing data", err)
	}
	if _, err := database.Exec(`INSERT INTO service_notification_maintenance(service_id,until_at,prior_down) VALUES('service','stamp',2)`); err == nil {
		t.Fatal("invalid previous state was accepted")
	}
	if _, err := database.Exec(`INSERT INTO service_notification_maintenance(service_id,until_at,prior_down) VALUES('service','stamp',1); DELETE FROM services WHERE id='service'`); err != nil {
		t.Fatal(err)
	}
	if err := database.QueryRow("SELECT COUNT(*) FROM service_notification_maintenance").Scan(&windows); err != nil || windows != 0 {
		t.Fatal("maintenance was not deleted with its service", err)
	}
	uri := url.URL{Scheme: "file", Path: filepath.Join(directory, fmt.Sprintf("nexa.pre-migration-v5-to-v%d.db", Version)), RawQuery: "mode=ro"}
	snapshot, err := sql.Open("sqlite", uri.String())
	if err != nil {
		t.Fatal(err)
	}
	defer snapshot.Close()
	var version int
	if err := snapshot.QueryRow("SELECT MAX(version),(SELECT COUNT(*) FROM admin_sessions) FROM schema_migrations").Scan(&version, &sessions); err != nil || version != 5 || sessions != 1 {
		t.Fatal("snapshot lost pre-upgrade schema or session", err)
	}
}
