-- Global pagination orders across categories.
CREATE INDEX idx_services_position ON services(position,id);
INSERT INTO schema_migrations(version,applied_at) VALUES(6,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
