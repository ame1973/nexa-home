# User guide

**English** | [繁體中文](zh-Hant/user-guide.md)

## Use the launcher

This guide describes the current release; older installations may lack some features. Check the [changelog](../CHANGELOG.md) before upgrading.

1. Open **Manage** and add a service. Search the bundled self-hosted app catalog to prefill a name, localized service description and logo, or enter the details yourself. Enter the primary URL of your own instance; the preset does not fill or contact the upstream project website. See the [catalog guide](service-catalog.md) for source and license notes.
2. Choose a built-in icon, a catalog logo, or upload a local icon. Uploaded raster dimensions must not exceed 512 × 512; each upload is limited to 1 MiB. JPG/JPEG uploads apply EXIF orientation and are stored and backed up as PNG without metadata. JPEG support requires a build containing this feature; older images still reject these uploads.
3. Optionally assign a category and up to 20 tags, mark a favorite, or hide a service/category.
4. Search names, descriptions, categories, or tags from the homepage. Space-separated terms must all match, in any order; choose a tag to narrow the results further. The tag selection stays in memory for the current page and is not saved to browser storage. Press `/` or <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd> to focus search. With a search or tag filter active, <kbd>Enter</kbd> opens the first result; use the up/down arrows to focus another result and <kbd>Enter</kbd> to open it. <kbd>Esc</kbd> returns focus to search, then clears the text. When no results match, **Clear** resets both text and tag.
5. In Manage, choose manual order with no text/tag/visibility filter to reorder. Explicit up/down controls support keyboard and mobile use. Editing a service also supports moving it to an empty category.
6. Use the palette button to choose a color palette, homepage layout, glass effect and optional personal background independently. The sun/moon menu controls dark/light/system. Personal styles and images stay in your browser; **Manage → Appearance** sets shared defaults. These options require a build containing independent layouts/backgrounds; older images may not provide them. See [themes and advanced CSS](themes.md) for image limits, library/JSON/CSS workflows and `/?appearance=safe` recovery without bypassing sign-in.
7. To monitor a service, edit it, enable **Monitor this service**, and enter a separate trusted HTTP(S) health-check URL and interval. Before saving, **Test health check** runs one server-side check without saving, recording history or sending notifications. Checks are off by default, start immediately, and normally repeat 30–86400 seconds after completion (default 60); ending a notification pause triggers an earlier check. Only 2xx responses are available; redirects are not followed. The homepage shows available, unavailable or unknown; administrators can review recent health events, but uptime is not calculated. Startup and restore stagger initial probes by up to five seconds, plus any wait for a free worker.
8. A signed-in administrator can choose a saved LAN or WAN link beneath a visible service card, or use **Open links using** to make cards open their primary, LAN or WAN URLs. A missing alternate falls back to the primary URL. The mode is saved only in this browser, contains no URLs, and only applies while signed in; visitors do not receive LAN/WAN links. Links follow each service's new-tab/same-tab setting. No network autodetection or probing of saved links occurs. Older builds may expose alternatives in their public API.

Select a category or Favorites heading to collapse or expand it. Public sites remember the choice in this browser; private sites keep it only in memory until reload. Neither choice enters the portable backup; searching still includes collapsed services.

Choose **Install app** at the bottom of the page or use your browser's install menu. On iPhone/iPad, use Safari's Share → Add to Home Screen. Installation does not provide offline access or bypass sign-in; remote devices still need HTTPS. Older releases may not include this feature.

Under **Manage → Services**, open a service's actions and select **Duplicate service** to review a new copy before saving. Names, links, icon, category and tags are copied; the new service is hidden, not favorited and has monitoring disabled.

Under **Manage → Services**, select individual rows or the current page to change category, visibility, or add/remove a tag in one confirmed operation. Selection persists across pages. All selected changes succeed or none do; if a selected service changed elsewhere, reload and select again. Moving a service or showing it may expose it on a public homepage.

In builds with the health overview, **Manage → Health overview** lists current statuses for all services, including hidden services and disabled monitors. Filter by status or open a service for details. The separate event list shows the newest 100 events across the site; it does not calculate uptime or turn monitoring gaps into successful checks.

Open a service in Manage and expand **Recent health events**. The administrator can review hidden services too. Events are retained for up to seven days and 10,000 events globally; the view shows at most the latest 100 per service. Monitoring restarts and disablement mark unknown boundaries; gaps are not measured uptime. History is excluded from portable backups and is cleared when configuration is restored; a complete stopped data archive includes it.

The operator can configure a trusted webhook and use **Manage → Notifications** to check status or send a test. The receiver gets service names and IDs, including hidden ones. Delivery is best-effort with no retries; configure it and review its privacy and limits in [deployment](deployment.md#optional-outage-notifications). Older releases may not include this feature.

For a monitored service, use **Pause notifications** in its editor for one hour, four hours, 24 hours, or a selected future time within 30 days. Monitoring and status continue. The pause survives an application restart; at expiry or when ended manually, the server promptly rechecks and applies the configured confirmation thresholds before reporting the current outage or a previously confirmed recovery. A request already in flight cannot be recalled, and delivery remains best-effort. Disabling monitoring or restoring a portable backup clears the pause; portable backups do not contain it, while complete stopped archives do.

Checks originate from the server or container, not the browser; a container's loopback is not the host. Busy queues may delay checks and the homepage refreshes results approximately every 15 seconds. Only visible services in visible categories show their status publicly; hidden services can still be checked. The check URL is private but included in backups. In builds with administrator diagnostics, reopen a monitored service to see the last saved check, including for hidden services, its time and a sanitized failure reason or HTTP status. Editing the form does not change the saved check until you save it. Do not put secrets in URLs, and review [network and restore safety](../SECURITY.md#content-and-network-boundaries).

When monitoring another container on the same Docker host, use a reachable service name and its internal port. See [Docker service health checks](deployment.md#docker-service-health-checks) for shared network setup across Compose projects and Portainer stacks.

Service health checks require a build or release containing this feature; a configuration change cannot add it to an older image.

Public mode exposes only visible services in visible categories, plus the categories/tags actually needed by those services. Private mode requires authentication before service data or private icons are returned. Password changes revoke every session, including the current session. Settings use revision checks: a conflicting draft stays intact until you explicitly reload it.

Changing a service's category preserves the service and updates both complete ordering scopes, including hidden services. Deleting a category moves its services to Uncategorized; individually visible services may become public. Review the confirmation before deleting a hidden category. A referenced icon cannot be deleted.

LAN and WAN links can be saved alongside the required primary URL. Recent health events are not an uptime calculation. Automatic network switching, offline mode, multiple users, and NAS/Docker control are not included.

## Import services from CSV

In builds containing CSV import, open **Manage → Services → Import services**. Choose a UTF-8 CSV file of at most 1 MiB and 5000 data rows. The header requires `name` and `url`; `category` and `tags` are optional, and columns may be reordered. Separate multiple tags with semicolons. Use CSV quoting for commas or quotes in a field. For example:

```csv
name,url,category,tags
Photos,https://photos.example.test/,Media,"Family;Photos"
"NAS, files",http://nas.example.test:5000/,Storage,Family
```

Choose **Preview import** and review every row, including validation errors and duplicate primary URLs. Matching uses the validated, normalized URL exactly, including existing hidden services and earlier valid rows in the same file. Invalid and duplicate rows are skipped. Only the remaining valid new rows are imported after confirmation; existing services are never overwritten.

Missing categories and tags are created. New categories are visible by default, but **every imported service is hidden** until an administrator explicitly shows it; an existing hidden category stays hidden. Imported services use the default icon and a primary link opened in a new tab. They do not enable health checks or add LAN/WAN links. Neither preview nor import contacts the supplied URLs or downloads icons.

Preview is a snapshot, not a reservation. If configuration changes before confirmation, preview the file again. The service, category, tag, position and complete portable-backup size limits remain enforced; all additions succeed in one transaction or none do. CSV contents are sent to the configured application server for preview and commit, not stored in browser storage; protect the file because it can contain private names and URLs. CSV import adds services and is different from a portable backup restore, which replaces configuration. Older releases do not gain this feature from configuration alone.

## Interface languages

Switch immediately with the globe button in the header. Language and personal appearance preferences stay in your browser; product manuals are available in English and Traditional Chinese.

Each language option uses its native name:

| Language           | Locale    |
| ------------------ | --------- |
| 繁體中文           | `zh-Hant` |
| 简体中文           | `zh-Hans` |
| English            | `en`      |
| 日本語             | `ja`      |
| 한국어             | `ko`      |
| Español            | `es`      |
| Français           | `fr`      |
| Deutsch            | `de`      |
| Português (Brasil) | `pt-BR`   |
| Русский            | `ru`      |
| العربية            | `ar`      |
| हिन्दी             | `hi`      |

A saved browser preference takes priority. Otherwise the first supported browser language is selected; unmatched preferences fall back to Traditional Chinese. Explicit Chinese scripts take precedence over region: `zh-Hant` stays Traditional and `zh-Hans` stays Simplified. Taiwan, Hong Kong and Macao default to Traditional Chinese; generic Chinese, mainland China, Singapore and Malaysia default to Simplified Chinese. Portuguese preferences use the Brazilian Portuguese translation.

Arabic switches layout and keyboard direction to right-to-left, including navigation, dialogs, menus and controls. URLs and hexadecimal colors remain left-to-right; user-entered names and descriptions are not translated. Switching back restores left-to-right layout. Language and personal appearance preferences are not shared site settings and do not enter portable backups. Administrator appearance defaults, custom tokens and CSS are shared settings and do enter backups.

The built-in interface uses system fonts on the **browser's device** and does not download web fonts. Minimal Linux clients need fonts covering the scripts they display, including CJK, Arabic and Devanagari. Missing glyphs or square boxes require a suitable client-side system font, not a change to the server or scratch container.

## Backup and restore

Use **Manage → Backup → Export backup** and include icons and the site background for a fully restorable portable copy. Protect private names and URLs, store backups outside the application data directory, and restore only trusted backups. See [backup, upgrade and recovery](backup-and-recovery.md) for the full format, limits, restore procedure and complete stopped-data backups.
