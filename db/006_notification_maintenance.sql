-- Maintenance is short-lived operational state, not portable configuration.
CREATE TABLE service_notification_maintenance (
    service_id TEXT PRIMARY KEY REFERENCES services(id) ON DELETE CASCADE,
    until_at TEXT NOT NULL,
    prior_down INTEGER NOT NULL CHECK(prior_down IN (0,1))
);
INSERT INTO schema_migrations(version,applied_at) VALUES(6,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
