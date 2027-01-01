# User guide

**English** | [繁體中文](zh-Hant/user-guide.md) | [简体中文](zh-Hans/user-guide.md) | [日本語](ja/user-guide.md)

[Add a service](#use-the-launcher) · [Search](#search-and-shortcuts) · [Manage visibility](#organize-services-and-control-access) · [Import CSV](#import-services-from-csv) · [Monitor](#monitor-services) · [Appearance](#appearance-and-installation) · [Languages](#interface-languages) · [Backups](#backup-and-restore)

This guide covers the features in this source tree. Check the [changelog](../CHANGELOG.md) for your installed version. Nexa Home has one administrator. It opens links to services you run separately. Manage containers and NAS settings in their respective consoles.

## Use the launcher

1. Open **Manage → Services → Add service**. Choose a [catalog preset](service-catalog.md) or enter the name and description yourself.
2. Enter the **primary URL** of your own instance. The service card opens this address. A preset supplies a name, description and logo and leaves the URL for you to fill in.
3. Pick a built-in icon, use the catalog logo or upload an icon. You can assign a category, add up to 20 tags, mark the service as a favorite or hide it.
4. Save the service. If the service and its category are visible, open the card on the homepage to verify the link.

**Icon uploads** can be up to 1 MiB, with raster images up to 512 × 512 pixels. Supported builds apply EXIF orientation to JPEG uploads and store and back them up as PNG without metadata. Older images may reject JPEGs.

A signed-in administrator can choose a saved LAN or WAN link beneath a visible service card, or use **Open links using** to make cards open their primary, LAN or WAN URLs. A missing alternate falls back to the primary URL. The mode is saved only in this browser, contains no URLs, and only applies while signed in; visitors do not receive LAN/WAN links. Links follow each service's new-tab/same-tab setting. Network rules are optional. The server never probes saved links to choose a destination. Older builds may expose alternatives in their public API.

**Customize homepage** creates up to eight browser-local dashboards. Choose categories, a tag, favorites, clock, health totals, recent or frequent services. Search stays within the active dashboard. Arrange cards within a category by dragging the handle or using the move buttons. Visit tracking starts only when a visit widget is enabled and stores counts for up to 100 recent service IDs per board. Clear history in the editor. Private dashboards last until you leave the page. With network rules configured, signed-in users can also choose automatic link selection or override it manually.

Large collections load in batches of 24 as you scroll. You can also use **Next**. Search includes all matching services, even those still off screen.

## Search and shortcuts

Search by name, description, category or tag. Every space-separated term must match, in any order. Choose a tag to narrow the results for the current page. If nothing matches, **Clear** resets the text and tag.

| Key | Action |
| --- | --- |
| <kbd>/</kbd>, <kbd>Ctrl</kbd> + <kbd>K</kbd> or <kbd>⌘</kbd> + <kbd>K</kbd> | Focus search |
| <kbd>Enter</kbd> | Open the first result when a search or tag filter is active, or open the focused card |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Move between results |
| <kbd>Esc</kbd> | Return to search, then press again to clear the text |

Select a category or Favorites heading to collapse or expand it. Public sites remember the choice in this browser; private sites keep it only in memory until reload. Neither choice enters the portable backup; searching still includes collapsed services.

## Organize services and control access

In Manage, choose manual order with no text/tag/visibility filter to reorder. Explicit up/down controls support keyboard and mobile use. Editing a service also supports moving it to an empty category.

Under **Manage → Services**, open a service's actions and select **Duplicate service** to review a new copy before saving. Names, links, icon, category and tags are copied; the new service is hidden, not favorited and has monitoring disabled.

Under **Manage → Services**, select individual rows or the current page to change category, visibility, or add/remove a tag in one confirmed operation. Selection persists across pages. All selected changes succeed or none do; if a selected service changed elsewhere, reload and select again. Moving a service or showing it may expose it on a public homepage.

Public mode exposes only visible services in visible categories, plus the categories/tags actually needed by those services. Private mode requires authentication before service data or private icons are returned. Password changes revoke every session, including the current session. Settings use revision checks: a conflicting draft stays intact until you explicitly reload it.

Changing a service's category preserves the service and updates both complete ordering scopes, including hidden services. Deleting a category moves its services to Uncategorized; individually visible services may become public. Review the confirmation before deleting a hidden category. A referenced icon cannot be deleted.

## Import services from CSV

Open **Manage → Services → Import services**. Use CSV to add new entries. To replace the configuration, use [backup and restore](#backup-and-restore).

- Choose a UTF-8 file with up to 5,000 data rows and a maximum size of 1 MiB.
- Include `name` and `url`. Optionally add `category` and `tags`. Columns can appear in any order.
- Separate tags with semicolons. Use CSV quoting for fields containing commas or quotes.

```csv
name,url,category,tags
Photos,https://photos.example.test/,Media,"Family;Photos"
"NAS, files",http://nas.example.test:5000/,Storage,Family
```

Choose **Preview import** and review every row, including validation errors and duplicate primary URLs. Matching uses the validated, normalized URL exactly, including existing hidden services and earlier valid rows in the same file. Invalid and duplicate rows are skipped. Only the remaining valid new rows are imported after confirmation; existing services are never overwritten.

Missing categories and tags are created. New categories are visible by default, but **every imported service is hidden** until an administrator explicitly shows it; an existing hidden category stays hidden. Imported services use the default icon and a primary link opened in a new tab. They do not enable health checks or add LAN/WAN links. Neither preview nor import contacts the supplied URLs or downloads icons.

Preview is a snapshot, not a reservation. If configuration changes before confirmation, preview the file again. The service, category, tag, position and complete portable-backup size limits remain enforced; all additions succeed in one transaction or none do. CSV contents are sent to the configured application server for preview and commit, not stored in browser storage; protect the file because it can contain private names and URLs.

## Monitor services

**Health trends** in the service editor show the success ratio of scheduled probes and mean response time for 24 hours, 7 days or 30 days. Missing samples are unknown. The last completed outage comes from recent transitions since monitoring started. Hourly totals are flushed every minute, retained for 720 hours and excluded from portable backups. Changing the target or interval resets the series.

1. Edit a service, turn on **Monitor this service** and enter a separate trusted HTTP(S) health-check URL. Monitoring is off by default. Before saving, use **Test health check** to run one check from the server without saving the draft, recording history or sending notifications.
2. Set the interval and save. The server checks the saved endpoint. Reopen the service to see the last check time, HTTP status or sanitized failure reason, including for hidden services.
3. Open **Manage → Health overview** to filter by status or inspect a service. This view includes hidden services and disabled monitors.

| Setting or result | What to expect |
| --- | --- |
| First check | Starts when enabled. Startup and restore spread initial checks over up to five seconds. A busy queue can add delay. |
| Interval | 30–86,400 seconds after each check completes. The default is 60 seconds. |
| Response | Only 2xx counts as available. Redirects are not followed. |
| Homepage | Refreshes approximately every 15 seconds. Visitors see available, unavailable or unknown for visible services in visible categories. |

Checks run from the server or container. Inside Docker, loopback reaches the container itself. Use a reachable service name and internal port. See [Docker health checks across stacks](deployment.md#docker-service-health-checks).

The check URL is private and included in backups. Keep secrets out of URLs and review [network and restore safety](../SECURITY.md#content-and-network-boundaries).

### Events and notifications

The overview lists the latest 100 events across the site. Open **Recent health events** on a service to see its latest 100 events. The server keeps up to 10,000 events across all services for up to seven days. Restarts and disabled monitoring mark periods of unknown status. The event history cannot measure uptime.

A complete stopped archive includes history. A portable export omits it, and restoring a configuration clears it.

Configure a trusted webhook, ntfy topic or Discord webhook in [deployment](deployment.md#optional-outage-notifications). Use **Manage → Notifications** to check delivery or send a test to all configured destinations. Tests omit service details. Outage and recovery alerts include service names, even for hidden services. The generic webhook also receives service IDs. Failed deliveries are not retried.

For a monitored service, use **Pause notifications** in its editor for one hour, four hours, 24 hours, or a selected future time within 30 days. Monitoring and status continue. The pause survives an application restart; at expiry or when ended manually, the server promptly rechecks and applies the configured confirmation thresholds before reporting the current outage or a previously confirmed recovery. A request already in flight cannot be recalled, and delivery remains best-effort. Disabling monitoring or restoring a portable backup clears the pause; portable backups do not contain it, while complete stopped archives do.

## Appearance and installation

Use the palette button to choose a color palette, homepage layout, glass effect and optional personal background independently. The sun/moon menu controls dark/light/system. Personal styles and images stay in your browser; **Manage → Appearance** sets shared defaults. These options require a build containing independent layouts/backgrounds; older images may not provide them. See [themes and advanced CSS](themes.md) for image limits, library/JSON/CSS workflows and `/?appearance=safe` recovery without bypassing sign-in.

Choose **Install app** at the bottom of the page or use your browser's install menu. On iPhone/iPad, use Safari's Share → Add to Home Screen. Installation does not provide offline access or bypass sign-in; remote devices still need HTTPS. Older releases may not include this feature.

## Interface languages

Switch immediately with the globe button in the header. Language and personal appearance preferences stay in your browser; manuals are available in English, Traditional Chinese, Simplified Chinese and Japanese.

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
