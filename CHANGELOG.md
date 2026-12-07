# Changelog

**English** | [繁體中文](CHANGELOG.zh-Hant.md)

Notable user-visible changes are recorded here. Dates for published releases are in UTC. The unreleased section describes source changes that are not part of a tagged release. See [GitHub Releases](https://github.com/ame1973/nexa-home/releases) for versioned downloads and complete notes.

## Unreleased

### Added

- Simplified Chinese and Japanese README translations, with desktop, mobile and management screenshots captured from the application using example data.
- A four-language introduction website with GitHub Pages deployment.

### Changed

- Streamlined public documentation to focus on using and developing Nexa Home.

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
