<div align="center">

<img src="site/images/nexa-home-logo.svg" alt="" width="128" height="128">

# Nexa Home

**A self-hosted dashboard for your NAS, homelab and everyday links.**<br>
One Go executable with an embedded web interface and local SQLite storage.

[![Release](https://github.com/ame1973/nexa-home/actions/workflows/release.yaml/badge.svg?branch=master)](https://github.com/ame1973/nexa-home/actions/workflows/release.yaml)
[![GitHub Release](https://img.shields.io/github/v/release/ame1973/nexa-home)](https://github.com/ame1973/nexa-home/releases)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**English** | [繁體中文](readme.zh-Hant.md) | [简体中文](readme.zh-Hans.md) | [日本語](readme.ja.md)

[Website](https://nexa.huanxiang.io/) · [Quick start](#quick-start) · [Features](#features) · [Documentation](#documentation) · [Contributing](#contributing) · [Latest release](https://github.com/ame1973/nexa-home/releases/latest)

</div>

![Nexa Home desktop launcher with example services](site/images/home-en.png)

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

- **Organize** favorites, categories and tags. Duplicate services, import CSV files, edit in batches and press <kbd>/</kbd> to search.
- **Monitor** trusted HTTP(S) endpoints. Review recent events and opt into webhook notifications.
- **Customize** five layouts, palettes, backgrounds and CSS. Choose a public or private homepage.
- **Access your dashboard** in 12 languages or add a home-screen shortcut. It requires a connection and respects sign-in settings. Export a portable backup with images to migrate your setup.

## Screenshots

| Manage your services                                                                | On your phone                                                                      |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| ![Nexa Home service management with example entries](site/images/management-en.png) | ![Nexa Home mobile launcher with example services](site/images/home-mobile-en.png) |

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
