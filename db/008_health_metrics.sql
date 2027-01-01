-- Operational samples are excluded from portable exports.
CREATE TABLE service_health_hours (
    service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    hour INTEGER NOT NULL,
    checks INTEGER NOT NULL CHECK(checks > 0),
    successes INTEGER NOT NULL CHECK(successes BETWEEN 0 AND checks),
    elapsed_us INTEGER NOT NULL CHECK(elapsed_us >= 0),
    PRIMARY KEY(service_id,hour)
) WITHOUT ROWID;
CREATE INDEX idx_health_hours_expiry ON service_health_hours(hour);
INSERT INTO schema_migrations(version,applied_at) VALUES(8,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
