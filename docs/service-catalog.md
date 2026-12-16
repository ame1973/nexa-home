# Self-hosted service catalog

**English** | [繁體中文](zh-Hant/service-catalog.md)

The add-service form includes a searchable catalog of 701 self-hosted applications. Each entry has a service name, project website, reported software license, local logo and a localized description of its purpose. Open-source license labels are ranked first; commercial, proprietary and unverified labels remain searchable. License labels come from catalog metadata and are not independent legal verification.

Selecting an entry fills the service name, localized description and bundled logo. It does **not** fill the primary URL with the public project website: enter the address of your own deployed instance. Searching or selecting stays local. The selected details remain editable.

Each service currently has a description in all 12 interface languages. Some translations are recorded with the `machine-translated` marker for later review. The absence of this marker does not establish how a translation was produced or whether a person reviewed it. All descriptions can be edited per service.

## Folder layout and maintenance

Each service has its own source folder under `apps/web/service-catalog/<service-id>/`:

- `metadata.json` — stable folder-matching `id`, `name`, `website`, `license`, `licenseKind`, `descriptionKey`, `logo` and `deprecated` fields; optional `descriptionSource`, `descriptionSourceUrl` and `descriptionCheckedOn` record where and when the English summary was checked.
- `logo.png` or `logo.svg` — the local logo source. PNG files must be at most 512 × 512; SVGs must pass the static local-content sanitizer. The build scanner copies only logos into `apps/web/public/service-catalog/<service-id>/` for same-origin serving; metadata and translation files are not publicly served.
- `locales/<locale>.json` — a `{ "description": "..." }` file for each of the 12 supported locale codes. A file may also include `"translation": "machine-translated"` to record translation provenance. The catalog builder requires all 12 files.

To add a service, add its folder, metadata, logo and all 12 locale files. To edit one service, change only its folder. Set `deprecated` to `true` to hide an upstream-retired service from new selections while keeping its old logo available to existing service records and backups.

Run `npm run catalog:build` to validate every folder and regenerate the merged browser/API indexes. The web build, type-check and test lifecycle run this scanner automatically before packaging. Do not edit `apps/web/src/lib/service-catalog.json`, `apps/web/src/lib/catalog-logos.json` or `api/service_catalog_icons.json` directly; they are generated from the folders.

Software-license metadata does not establish rights to a logo or trademark. Bundled marks are used only to identify compatible services and do not imply endorsement. Review applicable logo permissions before redistributing the assets outside this application.
