# Changelog

**English** | [繁體中文](CHANGELOG.zh-Hant.md) | [简体中文](CHANGELOG.zh-Hans.md) | [日本語](CHANGELOG.ja.md)

Notable user-visible changes are recorded here. Dates for published releases are in UTC. See [GitHub Releases](https://github.com/ame1973/nexa-home/releases) for versioned downloads and complete notes.

## Unreleased

### Added

- Test an unsaved health-check configuration from the server before enabling monitoring.
- Duplicate a service into a hidden, unmonitored draft and choose primary, LAN or WAN card links manually in the signed-in browser.
- Pause notifications for a monitored service until a chosen time while checks continue; recheck and reconcile notifications when the pause ends.
- Start a loopback-only HTTP installation with the explicit `serve-local` mode; ordinary serving retains its existing secure defaults.
- Import new services from CSV with a preview of invalid and duplicate rows. New services are hidden, and the import never contacts supplied URLs.
- Choose from a searchable 701-app self-hosted catalog to prefill names, descriptions and bundled logos; enter the local service URL yourself. All entries include service descriptions in the 12 interface languages.
- View the encoded portable-backup capacity and an approaching-limit warning before a write is rejected.
- Review current service health and recent events in an administrator-only overview, including hidden services.
- Optionally require consecutive failures and recoveries before sending webhook notifications; the default remains one check for each.

### Changed

- Reduce initial homepage JavaScript by loading the full service catalog only when adding or editing a service.
- Build and test with Node.js 26.15.0 or later in the 26.x release line.
- Search for multiple terms across service fields and filter the homepage by tag. Tag selections stay in page memory.

### Fixed

- Keep catalog controls and icon tabs usable with long translations on narrow screens.
- Avoid a brief return to sign-in after logging in to a private homepage.

### Upgrade and compatibility

- Upgrading to database schema 7 takes a private pre-migration snapshot; retain an off-volume complete backup and a compatible older version for rollback. Portable backup format remains version 4 and excludes temporary notification pauses.

## 1.5.0 — 2026-12-08

### Added

- Collapse homepage categories and favorites, and open search results using the keyboard. Public collapse preferences stay in the browser; private preferences are kept only in memory.
- Select services across pages and apply confirmed category, visibility or tag changes atomically.
- Install the launcher as an application shortcut; this does not provide offline access or bypass authentication.
- Review bounded recent health events as an administrator, including for hidden services. Monitoring gaps remain unknown rather than measured uptime.
- Optionally send outage and recovery events to a trusted webhook. Delivery is best-effort, without retries; the receiver obtains service names and IDs, including hidden services.
- A browser-local backup reminder suggests another image-inclusive export after 30 days. It records the start of an export, not successful storage or recovery.
- Simplified Chinese and Japanese README translations, example application screenshots, a four-language introduction website and the Nexa Home logo.

### Changed

- Streamlined public documentation to focus on using and developing Nexa Home.

### Fixed

- Clear private state across tabs after logout and isolate concurrent session refreshes.
- Improve backup-reminder contrast and fit batch controls on narrow screens.

### Upgrade and compatibility

- Upgrading an existing database to schema version 5 creates a private pre-migration snapshot. It contains authentication state but not matching icons and is not an off-volume backup. Before upgrading, keep a portable export and a complete stopped data archive; use the pre-upgrade archive and a compatible older version for rollback. See [backup and recovery](docs/backup-and-recovery.md#upgrade-protocol).
- Portable backups remain version 4. Recent health events are not exported and are cleared when configuration is restored.

## 1.4.0 — 2026-12-07

### Added

- Signed-in administrators can manually open saved LAN/WAN links from visible service cards without automatically probing saved service URLs.
- Administrator-only latest health diagnostics, including hidden services and sanitized failure categories or HTTP status codes.
- Restore previews show access modes and all validated health-check targets, including hidden services, before confirmation without contacting those targets.

### Fixed

- Anonymous homepage responses no longer expose LAN/WAN service links; this changes the public API response for visible services.
- Automatic health-status polling no longer extends an authenticated session's idle deadline.
- Updated development dependencies to address security advisories.

### Performance

- Reduced service hydration and repeated homepage grouping for larger catalogs.

## 1.3.0 — 2026-11-16

### Added

- Independently selectable color palettes and homepage layouts, with translucent glass, responsive feedback and reduced-motion/transparency support.
- Shared and browser-local PNG/JPEG/WebP background images with explicit preview, safe recovery and storage limits. Full backups use version 4 and include the shared image; versions 1–3 remain importable.

### Fixed

- Appearance previews stop when the edited settings change, and redundant search tile rendering is reduced.

## 1.2.0 — 2026-11-11

### Added

- Opt-in service health checks with a separate trusted HTTP(S) endpoint, configurable interval and latest homepage status. Backup version 3 retains the configuration; versions 1 and 2 remain importable.
- JPG/JPEG icon uploads are validated, oriented using EXIF and stored as metadata-free PNG; portable backups keep the normalized PNG.
- Distinct launcher layouts and previews for the built-in presets.

### Fixed

- Updated the Go toolchain and container builder to 1.27.4 to address `GO-2026-6859`.

## 1.1.0 — 2026-11-09

### Added

- Five appearance presets, custom theme tokens, a browser-local theme library, arbitrary CSS and safe appearance recovery.
- Backup version 2 retains shared appearance settings while continuing to accept version 1 imports.
- A standalone, prebuilt GHCR Compose quick start for Linux amd64 and arm64.

### Fixed

- Database upgrades retain a private pre-migration snapshot, and `doctor` remains read-only.
- Recovered safely from invalid cached appearance data and allowed theme-library IDs on explicitly permitted HTTP origins.

## 1.0.1 — 2026-11-06

### Added

- Expanded the interface to 12 languages, including Simplified Chinese, Japanese and Arabic right-to-left layouts, with script-aware browser-language detection and per-browser preferences.
- The first published stable multiarchitecture image and versioned executable archives, with licenses, checksums and an immutable image digest.

## 1.0.0 — 2026-11-05

### Added

- Single-administrator setup protected by an expiring local startup token, password login, session expiry/logout, CSRF protection and all-session password revocation.
- Public/private launchers with services, favorites, visible categories/tags, local search and safe primary HTTP(S) links.
- Traditional Chinese/English UI, dark/light/system themes, optional glass effects, reduced-motion support, keyboard controls and responsive management navigation.
- Service/category/tag management, hidden-inclusive keyboard/drag ordering and revision-aware settings that retain conflicting drafts.
- Local Lucide icons and bounded validated PNG/WebP/inert SVG uploads, with private/reference-aware delivery and safe deletion.
- Full portable JSON export, validated restore preview, explicit replacement and bounded single-use import tokens; destination authentication/audit state is preserved.
- One CGO-free Linux Go executable with embedded frontend, SQLite, structured UTC logs, healthcheck, graceful shutdown, private single-writer storage and offline doctor.
- Pinned nonroot scratch Docker images for Linux amd64/arm64, hardened Compose deployment, HTTPS proxy example and complete Traditional Chinese/English deployment/security/backup/upgrade/recovery documentation.
- Dependency license notices retained with binary/container distributions; verification is reproducible from locked dependencies.

### Limits and compatibility

- Initial database schema version 1 and portable backup format version 1. No default account, demo data, remote favicon fetch or stored-service probing is installed.
- The complete portable configuration, including exact base64 expansion, is capped at 16 MiB; overflow is atomic `409 LIMIT_EXCEEDED`.
- LAN/WAN alternatives are stored, but the launcher opens the primary link. Automatic network selection, health polling, PWA/offline behavior, multiple users and Docker/NAS control are not included.
- See [release notes](docs/release-notes-1.0.0.md) for operating requirements and [SECURITY.md](SECURITY.md) for the reviewed, expiring unused OpenPGP module advisory exception. No direct/transitive runtime OpenPGP import is permitted, and every unhandled scanner finding remains fatal.
