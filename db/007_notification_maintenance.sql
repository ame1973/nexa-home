-- Reconcile both version 6 histories: stable builds added the index,
-- while early development builds added maintenance state instead.
CREATE INDEX IF NOT EXISTS idx_services_position ON services(position,id);

-- Maintenance is short-lived operational state, not portable configuration.
CREATE TABLE IF NOT EXISTS service_notification_maintenance (
    service_id TEXT PRIMARY KEY REFERENCES services(id) ON DELETE CASCADE,
    until_at TEXT NOT NULL,
    prior_down INTEGER NOT NULL CHECK(prior_down IN (0,1))
);
INSERT INTO schema_migrations(version,applied_at) VALUES(7,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
