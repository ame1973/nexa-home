<div align="center">

<img src="site/images/nexa-home-logo.svg" alt="" width="128" height="128">

# Nexa Home

**A self-hosted homepage for your NAS, homelab and everyday links.**<br>
Search your services, check their status and open a favorite from any device. One Go executable serves the UI and stores your data in SQLite.

[![Release](https://github.com/ame1973/nexa-home/actions/workflows/release.yaml/badge.svg?branch=master)](https://github.com/ame1973/nexa-home/actions/workflows/release.yaml)
[![GitHub Release](https://img.shields.io/github/v/release/ame1973/nexa-home)](https://github.com/ame1973/nexa-home/releases)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**English** | [繁體中文](readme.zh-Hant.md) | [简体中文](readme.zh-Hans.md) | [日本語](readme.ja.md)

[Website](https://nexa.huanxiang.io/) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [Features](#features) · [Documentation](#documentation) · [Contributing](#contributing) · [Latest release](https://github.com/ame1973/nexa-home/releases/latest)

</div>

![Grouped cards · Future Glass · Desktop homepage with favorites and media services](site/images/home-en.png)

## Quick start

For a **new local installation**, run this on the computer where you use the browser. Use Docker Engine 28.0+ with Linux containers on amd64 or arm64. The image must support `serve-local`.

```sh
docker run -d --pull always \
  --name nexa-home \
  -p 127.0.0.1:8080:8080 \
  -v nexa-home-data:/data \
  ghcr.io/ame1973/nexa-home:latest \
  serve-local
```

1. Wait for `docker ps` to show `healthy`, then open <http://127.0.0.1:8080/setup>.
2. Run `docker logs nexa-home` locally. Use the one-time token to create the administrator. There is no default password. The token expires in 30 minutes. Keep it and the startup logs private.
3. Sign in and choose **Manage → Services → Add service**. Pick a preset, enter your own service URL and save.

> [!WARNING]
> `serve-local` enables HTTP cookies for local use. Other containers on the default bridge and Docker or host administrators can reach the backend. For access from another device, [configure HTTPS and secure cookies](docs/deployment.md#https-and-proxy-trust) before making it reachable.

**Upgrading or switching to Compose?** [Back up first](docs/backup-and-recovery.md#upgrade-protocol) and [check the volume](docs/deployment.md#updating-a-docker-run-installation). Docker run uses `nexa-home-data` and the supplied Compose project uses `nexa-home_nexa_data`. Stop the old instance before reusing its volume. Pulling `latest` leaves running containers on their original image.

## Features

- **Find a service.** Press <kbd>/</kbd> to search across names, descriptions and tags. Pin favorites or make separate dashboards for work and home in your browser.
- **Set up your homepage.** Pick a layout and palette independently. Choose light or dark mode, add a background or use custom CSS. Save a personal style in your browser or set a shared default as an administrator.
- **Manage your collection.** Choose from 700+ presets and supply your own URL, or import a CSV file. Filter services, update tags in bulk and preview edits before saving.
- **Check availability.** Enable checks for trusted HTTP(S) endpoints. Select a status in Health overview to filter services, review recent events or set up webhook alerts.
- **Control access.** Choose a public or private homepage, switch between 12 languages and export a portable backup with images. Home-screen shortcuts require a connection and follow your sign-in settings.

## Screenshots

[Compare all five layouts](https://nexa.huanxiang.io/#layouts)

The image at the top pairs Grouped cards with Future Glass. The same sample services appear in every view. Switching layouts changes typography, backgrounds, buttons and cards while preserving the service order.

| Compact index · Graphite | Side headings · Tide |
| --- | --- |
| ![Compact index · Graphite](site/images/layout-graphite-en.png) | ![Side headings · Tide](site/images/layout-tide-en.png) |

| Shelves · Forest | Centered gallery · Dune |
| --- | --- |
| ![Shelves · Forest](site/images/layout-forest-en.png) | ![Centered gallery · Dune](site/images/layout-dune-en.png) |

### Admin dashboard

Jump from service, category and tag totals to their lists. The sidebar remembers its collapsed state in this browser.

![Admin dashboard with service filters and a backup reminder](site/images/management-en.png)

| Mobile homepage | Mobile service editor |
| --- | --- |
| ![Favorites in the Tide palette](site/images/home-mobile-en.png) | ![Jellyfin preview and shortcuts to six editing sections](site/images/editor-mobile-en.png) |

## Documentation

| Guide | Topics |
| --- | --- |
| [User guide](docs/user-guide.md) | Add services, search, import CSV and manage access |
| [Service catalog](docs/service-catalog.md) | Browse 700+ presets or contribute a new one |
| [Deployment](docs/deployment.md) | Docker Compose, HTTPS, Linux binaries and troubleshooting |
| [Backup and recovery](docs/backup-and-recovery.md) | Export data, upgrade and roll back |
| [Themes](docs/themes.md) | Adjust appearance, edit CSS and recover a broken layout |
| [Development](docs/development.md) | Build from source and run tests |

[HTTP API](api/openapi.yaml) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md)

## Contributing

Help improve the docs, translations, service catalog or code. The [contribution guide](docs/development.md#contributing) lists the relevant files and checks.

[Report a bug or suggest a feature](https://github.com/ame1973/nexa-home/issues). For bugs, include your version, deployment method and steps to reproduce with sample data.

Report vulnerabilities privately via the [security policy](SECURITY.md).

## License

Nexa Home is licensed under the [MIT License](LICENSE). Third-party dependencies retain their own licenses. Preserve [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) when redistributing. The runtime image includes both files under `/usr/share/licenses/nexa-home/`. See [third-party license sources](licenses/readme.md).
