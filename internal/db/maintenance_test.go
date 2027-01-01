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

func TestMaintenanceMigrationReconcilesBothVersionSixHistories(t *testing.T) {
	for _, lineage := range []string{"stable", "development"} {
		t.Run(lineage, func(t *testing.T) {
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
			if lineage == "stable" {
				schema, err := migrations.Files.ReadFile("006_service_order.sql")
				if err != nil {
					t.Fatal(err)
				}
				if _, err := legacy.Exec(string(schema)); err != nil {
					t.Fatal(err)
				}
			} else {
				// Reproduce the original dev branch's version 6, including data.
				if _, err := legacy.Exec(`CREATE TABLE service_notification_maintenance (
					service_id TEXT PRIMARY KEY REFERENCES services(id) ON DELETE CASCADE,
					until_at TEXT NOT NULL,
					prior_down INTEGER NOT NULL CHECK(prior_down IN (0,1))
				);
				INSERT INTO schema_migrations(version,applied_at) VALUES(6,'stamp');
				INSERT INTO service_notification_maintenance(service_id,until_at,prior_down) VALUES('service','2030-01-01T00:00:00Z',1);`); err != nil {
					t.Fatal(err)
				}
			}
			if err := legacy.Close(); err != nil {
				t.Fatal(err)
			}
			database, err := Open(context.Background(), directory)
			if err != nil {
				t.Fatal(err)
			}
			var version, indexCount, windows, sessions int
			if err := database.QueryRow(`SELECT (SELECT MAX(version) FROM schema_migrations),
				(SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND name='idx_services_position'),
				(SELECT COUNT(*) FROM service_notification_maintenance),
				(SELECT COUNT(*) FROM admin_sessions)`).Scan(&version, &indexCount, &windows, &sessions); err != nil {
				t.Fatal(err)
			}
			wantWindows := 0
			if lineage == "development" {
				wantWindows = 1
				var until string
				var priorDown int
				if err := database.QueryRow(`SELECT until_at,prior_down FROM service_notification_maintenance WHERE service_id='service'`).Scan(&until, &priorDown); err != nil || until != "2030-01-01T00:00:00Z" || priorDown != 1 {
					t.Fatalf("development maintenance state lost: until=%q priorDown=%d err=%v", until, priorDown, err)
				}
			}
			if version != Version || indexCount != 1 || windows != wantWindows || sessions != 1 {
				t.Fatalf("version=%d index=%d windows=%d sessions=%d", version, indexCount, windows, sessions)
			}
			if err := database.Close(); err != nil {
				t.Fatal(err)
			}
			// A successful upgrade is idempotent, even with its snapshot present.
			database, err = Open(context.Background(), directory)
			if err != nil {
				t.Fatal(err)
			}
			database.Close()
			uri := url.URL{Scheme: "file", Path: filepath.Join(directory, fmt.Sprintf("nexa.pre-migration-v6-to-v%d.db", Version)), RawQuery: "mode=ro"}
			snapshot, err := sql.Open("sqlite", uri.String())
			if err != nil {
				t.Fatal(err)
			}
			defer snapshot.Close()
			if err := snapshot.QueryRow("SELECT MAX(version) FROM schema_migrations").Scan(&version); err != nil || version != 6 {
				t.Fatalf("pre-upgrade snapshot: version=%d err=%v", version, err)
			}
		})
	}
}
