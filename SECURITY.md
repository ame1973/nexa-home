# Security

**English** | [繁體中文](SECURITY.zh-Hant.md) | [简体中文](SECURITY.zh-Hans.md) | [日本語](SECURITY.ja.md)

## Supported scope and reporting

Nexa Home is a single-administrator application for a trusted self-hosting operator. Keep the application, browser and reverse proxy patched. It is not an identity provider, a multi-tenant boundary, a Docker control plane or a replacement for a firewall. Do not grant it a Docker socket, host networking, privileged mode or access to unrelated NAS files.

For a suspected vulnerability, use this repository's private vulnerability reporting channel when enabled. Otherwise ask the maintainers for a private reporting channel without posting exploit details or sensitive data publicly. Include the application version, a minimal synthetic reproduction, expected behavior and impact. Never submit real setup tokens, session cookies, passwords, private service URLs, logs or backups in an issue. No private reporting address is implied if the repository has not configured one.

## Transport and the reverse proxy

- Use HTTPS for remote access. Set `NEXA_PUBLIC_ORIGIN` to the exact external origin, including a nondefault port when applicable. Publish at the origin root, not under an application subpath.
- Leave `NEXA_ALLOW_HTTP_COOKIE=false`. An explicit `true` is only for isolated loopback or a trusted HTTP LAN; the application warns on startup. Secure cookies cannot make a public HTTP connection safe.
- Trust only actual proxy peer IPs or narrowly defined networks. `0.0.0.0/0` and `::/0` are rejected. On a Docker bridge, a host proxy may appear as the bridge gateway, not `127.0.0.1`. Leave trust empty if the peer is not known; forwarded client addresses will then be ignored.
- Origin checks never infer trust from forwarded host/protocol headers. Incoming `Origin` or same-origin `Referer` must match. There is no permissive CORS mode. Forwarding uses only the trusted suffix of the client-IP chain.
- Do not add a shared proxy cache for HTML, APIs, private icons or backups. Preserve application security and no-store headers. See [deployment](docs/deployment.md) and the [NGINX example](deploy/nginx.conf.example).

## Administrator and sessions

First run generates a random 256-bit setup token. Only its hash remains in process memory; it expires after 30 minutes. The plaintext appears only in local startup output, even at the `error` log level. Treat startup output as a secret. The token is never returned by an HTTP endpoint. Restart an uninitialized instance to issue a new token. Initialization is atomic and never installs a default username or password.

Passwords are hashed with Argon2id using 19 MiB, two iterations, parallelism one, a random 16-byte salt and a 32-byte output. Choose a unique 12–128-character password and store it in a password manager. Password changes require the current password and revoke every session, including the current one.

Session cookies are opaque 256-bit values with HttpOnly, SameSite=Lax and secure-by-default flags. Only digests are persisted. Sessions expire after 12 hours of inactivity or seven days absolutely. Authenticated requests normally refresh the idle deadline; `/api/v1/auth/me` and automatic homepage, administrator health-status and maintenance polling validate the session but do not refresh it. The homepage rechecks a session approximately every 15 seconds while displaying alternative links; failed verification hides those controls, and a 401 clears cached private data. Information already delivered to a browser cannot be recalled. Browser-only interactions, such as local search, do not themselves send an authenticated request. Authenticated mutations also require the synchronized CSRF token. CSRF and import tokens remain in browser memory. Browser storage holds presentation preferences, the link-mode choice (not its URLs), public collection-collapse identifiers and the local backup-download reminder timestamp, never backup contents or credentials. A transient cross-tab logout signal contains no catalog data.

Persistent login/setup rate limits survive restarts. Five failed attempts lock a bucket for 15 minutes. The limiter has a bounded 4096-bucket capacity and fails closed when saturated. Do not run multiple writers or disable the data lock to evade a lockout.

## Visibility is not encryption

Public mode intentionally publishes visible services in visible categories and only their necessary categories/tags. In builds with protected alternative links, anonymous bootstrap responses include only each visible service's primary link; LAN/WAN links require an authenticated administrator. Older builds can expose all stored links in the public API, even when the interface does not show them. A hidden category hides its children from the public launcher, even for an administrator viewing that launcher. Deleting the category moves its services to Uncategorized: individually visible services can become public. Review the confirmation before deleting a hidden category.

Private mode requires a session before configuration, private icons or the shared background are returned. Public mode makes the shared background available to visitors. Uploaded icons that are unreferenced or referenced only by hidden services cannot be retrieved anonymously. The application does not cache the private service catalog in browser storage; protected requests are cancelled before cached state is cleared. Deliberately saved presentation names/CSS are separate and persist independently, so they must never contain private catalog content or secrets.

The database and backups are not encrypted by the application. Host root, the Docker administrator, the data-directory owner, disk snapshots and backup operators are trusted. Use disk/backup encryption and host access controls. A copied infrastructure backup contains password/session digests and audit history; it must be treated as sensitive even though plaintext passwords are not stored.

## Content and network boundaries

The server never fetches saved service links, remote favicons or uploaded URL references. Optional health checks are separate, explicitly configured administrator-only targets; they never derive their address from a saved service link. Private LAN URLs are allowed because the launcher is for NAS services, but only validated HTTP(S) links are stored. URL userinfo, unsafe schemes, encoded controls and ambiguous hosts are rejected. New-tab links use `noopener noreferrer`; names/descriptions are rendered as text.

Health checks are disabled by default. Saving an enabled check or explicitly testing a draft authorizes outbound requests from the server or container's network, including to reachable private, loopback or infrastructure addresses. A container's loopback is the container itself, not the host. Restrict administrator access, configure only trusted endpoints and use network egress/firewall rules where appropriate; this feature is not an SSRF isolation boundary. Do not put secrets in the URL or query string: the configuration is private but stored in the database and included in portable backups. Public bootstrap and health responses reveal only the latest status for visible services in visible categories, not the check URL. Hidden services can still be checked.

Checks issue an HTTP GET immediately and then wait the configured 30–86400 seconds after each completion; ending a notification pause requests an earlier check. Only a 2xx response is up; timeouts, TLS failures, redirects and other responses are down. The client verifies TLS, does not follow redirects or use environment proxies, and sends no browser cookies, Authorization or Referer. Response bodies are not stored. A five-second timeout and a worker pool configured by `NEXA_HEALTH_CONCURRENCY` (16 by default, 1–64) bound scheduled checks; a busy queue can delay them. Administrator-only manual tests use the same probe rules and allow at most four concurrent requests, separately from the scheduled worker pool. Tests do not save configuration, write health history or send notifications. The latest result is in memory; builds with health history also keep bounded status transitions and unknown monitoring boundaries, not uptime calculations. Checks resume on startup and after restoring a version 3 or 4 backup; restore only trusted backups and review their targets before committing. Results can also be visible to visitors in public mode.

In builds with administrator diagnostics, the service editor can show the latest result for a hidden service as well as a visible one. The authenticated diagnostic response contains the status, timestamp, HTTP status code, a bounded failure category and, when notifications are enabled, the confirmed notification state; it omits the health URL, raw errors and response body. Certificate verification failures are distinguished as TLS failures; other TLS errors may be classified as network failures. A stale result is unknown, and changing the editor draft does not change the saved check until the form is saved.

Optional outage notifications are disabled unless the operator explicitly configures a webhook. The receiver obtains service names and IDs, including hidden services, and may retain or forward them; trust it accordingly. The URL can contain a secret in its path or query, so restrict access to the process environment, `.env`, Docker inspection and rendered Compose output. It is not stored in the database or portable backup and is not returned by the notification API. HTTPS is required unless the separate HTTP exception is explicitly enabled for an isolated trusted network. The client verifies TLS and never follows redirects, uses environment proxies or forwards session credentials. Queued events and status are in memory, not guaranteed and not retried; monitor the receiver independently. Optional consecutive-check thresholds delay outage and recovery confirmation; confirmed state is not proof of delivery. A maintenance pause suppresses notifications, not health checks; an already in-flight request cannot be recalled. Pauses persist across restart but are cleared by portable restore, and expiration triggers a fresh check. See [deployment](docs/deployment.md#optional-outage-notifications) for payload and limits.

Icons are uploaded files, not remote downloads. PNG is decoded/re-encoded; JPEG is decoded, oriented using EXIF, and stored as PNG without metadata; WebP is fully decoded and validated; and SVG is rebuilt from a strict inert allowlist. Raster dimensions are at most 512 × 512; each file is at most 1 MiB. SVG scripts, events, entities, external references, animation and arbitrary styles are rejected. Asset paths are content-addressed and confined by `os.Root`, with no-overwrite publication and rollback cleanup.

Background uploads are separate from icons: PNG, JPEG and WebP only, up to 4 MiB, 4096 pixels per side and 8,847,360 pixels total. Shared PNG/JPEG are re-encoded, with JPEG orientation applied and metadata removed; validated WebP and browser-local images may retain metadata. Do not upload sensitive images or metadata. Shared background changes use the normal authenticated CSRF/Origin, revision and portable-budget checks; the same-origin image response uses no-store and private-mode authentication. Personal images stay in browser IndexedDB and are not exported. No remote background URL is fetched.

CSV service import is administrator-only and requires CSRF and same-origin checks. The bounded CSV is parsed as data, never executed, and supplied URLs are validated but not contacted. Preview does not write; commit rechecks the configuration fingerprint and performs all additions transactionally. Duplicate or invalid rows are skipped, and imported services are hidden by default. Treat CSV files as sensitive when they contain private names or addresses.

JSON rejects unknown/duplicate keys, invalid UTF-8 and excessive nesting. Ordinary JSON bodies are limited to 128 KiB; settings updates allow the base64 expansion of a 4 MiB image plus 512 KiB for other fields, including JSON-escaped CSS. Portable backups are limited to 16 MiB. The entire restorable configuration, including exact base64 expansion, must remain within that 16 MiB budget. Entity and icon writes enforce it inside their transaction. Counts are bounded to 5000 services/categories/tags each and 1024 icons. A restore validates its graph and files before a separately confirmed, session-bound, five-minute, single-use commit. Credentials, sessions, rate limits and audit history are never replaced by a portable restore.

The script CSP is self-only: no inline scripts, eval, remote fonts or third-party analytics. Style elements use the response's nonce where needed; Sonner's stylesheet is external. Style attributes remain permitted for UI positioning and validated colors, not arbitrary script execution. Frames, objects and a foreign base URI are disallowed.

## Custom themes and advanced CSS

Token definitions are bounded to 16 KiB, use a closed versioned schema, and derive contrast-checked text/control colors. Raw CSS is a separate UTF-8 field/file capped at 64 KiB without NUL, not a selector/property allowlist. Shared CSS requires the authenticated administrator, CSRF/Origin checks and the existing revision/portable-budget transaction. A browser's personal CSS affects only that browser. UI CSS does not relax the inert SVG upload rules.

Treat CSS authors as trusted presentation editors: CSS can hide controls, obscure a warning, impersonate visible UI or undermine accessibility. It is not a secret store or a multi-tenant isolation boundary. Shared styling is delivered to browsers allowed to access the site and appears in portable backups; browser-only styles/libraries remain local. Do not put credentials, private names or URLs in presentation definitions.

Styles are inserted using nonce-bearing `style.textContent`, never HTML interpolation. Cached CSS receives each new document's style nonce before paint. The unchanged CSP blocks external imports/fonts/images and inline/eval scripts; existing same-origin and permitted data/blob image rules still apply. The server never fetches CSS URLs. Explicit preview is temporary and Escape restores the prior style. `/?appearance=safe` disables custom tokens, CSS and background images without altering settings, creating a session or bypassing private/admin authentication. See [theme operation and recovery](docs/themes.md). Arbitrary CSS has no automatic accessibility guarantee; do not loosen CSP/TLS to make it work.

## Storage and runtime

Use a dedicated nonroot OS user and private local storage: directories `0700`, database/lock files `0600`. The process checks ownership, rejects symlink data paths and multiply linked lock files, and acquires an exclusive Linux file lock before SQLite open, migration or asset collection. Never remove a live lock inode. SQLite WAL and its assets belong to one process and one local filesystem; live NFS/SMB/synchronization and multiple replicas are unsupported.

The supplied container runs as UID/GID `10001:10001` with a read-only root filesystem, a small noexec tmpfs, dropped capabilities and no-new-privileges. Its scratch runtime contains no shell, Node, compiler or package manager. Node and Go builder images are pinned by version and digest. Go symbol information is retained for accurate executable vulnerability analysis; filesystem build paths are trimmed.

Logs contain structured route templates, status, request ID and timing rather than request bodies, cookie headers or query strings. The first-run setup-token message is the deliberate local exception. Restrict Docker/NAS log access, rotate logs and do not upload unredacted startup logs. There is no remote telemetry.

## Release artifacts and the project website

Download executables and images only from the intended repository and registry. Check the version, verify the provided checksums and image digest, and keep a backup before upgrading. Checksums detect corruption but do not independently establish publisher identity. See [release downloads and verification](docs/deployment.md#release-downloads-and-verification).

The project website is public and separate from a Nexa Home installation. Never place private data, startup logs or credentials in its files or screenshots. Repository maintainers should protect `master`, restrict who can change workflows or deployments, and restrict the `github-pages` environment to `master`. An environment name alone does not restrict other workflows.

## Dependency checks and the OpenPGP advisory

Run the following on a frontend-built source tree:

```sh
npm audit --include=dev
go run golang.org/x/vuln/cmd/govulncheck@v1.9.0 -show verbose ./api/... ./cmd/... ./db/... ./internal/...
go run golang.org/x/vuln/cmd/govulncheck@v1.9.0 \
  -mode=binary -show verbose bin/nexa-home
npm run scan:image
```

The image scanner uses a saved local image archive, never a Docker-socket mount or image publication. Its JSON reports stay under ignored `.local/security/reports/`. It scans all severities and returns nonzero for every finding. When a valid report is produced on failure, the current report is also printed; an earlier report is not presented as the new result if the scan fails before producing one.

The previously reviewed [GO-2026-5932](https://pkg.go.dev/vuln/GO-2026-5932) exception applied only to `golang.org/x/crypto v0.58.0`. The updated `golang.org/x/crypto v0.60.0` no longer contains OpenPGP in that module, so the exception has been retired. Nexa Home imports Argon2id and BLAKE2b, not the separate OpenPGP module. CI continues to reject direct or transitive OpenPGP runtime imports.

[.trivyignore.yaml](.trivyignore.yaml) now contains no vulnerability exceptions, and the policy tests enforce that state. The scanner retains `--show-suppressed` so any future suppression remains visible. Never replace a failing gate with a severity-wide omission, blanket ignore-unfixed policy, removed build metadata or incompatible forced dependency override.

See [backup and recovery](docs/backup-and-recovery.md) before an upgrade, host migration or credential recovery.
