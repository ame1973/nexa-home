-- Recent health transitions are operational history, not portable configuration.
CREATE TABLE service_health_events (
    id INTEGER PRIMARY KEY,
    service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK(status IN ('unknown','up','down')),
    reason TEXT CHECK(reason IS NULL OR reason IN ('started','disabled','http','timeout','dns','tls','network')),
    http_status INTEGER CHECK(http_status IS NULL OR (typeof(http_status)='integer' AND http_status BETWEEN 100 AND 999)),
    occurred_at TEXT NOT NULL
);
CREATE INDEX idx_health_events_service ON service_health_events(service_id,id DESC);
CREATE INDEX idx_health_events_time ON service_health_events(occurred_at);
INSERT INTO schema_migrations(version,applied_at) VALUES(5,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
