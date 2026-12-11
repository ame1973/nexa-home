<div align="center">

<img src="site/images/nexa-home-logo.svg" alt="" width="180" height="180">

# Nexa Home

**One home for your self-hosted services.**

A clean, personal launcher for your NAS, homelab and everyday links.<br>
One Go process, local SQLite, and no separate database service.

**[Latest release](https://github.com/ame1973/nexa-home/releases/latest)** · Batch management, health events, optional notifications and an installable shortcut.

**English** | [繁體中文](readme.zh-Hant.md) | [简体中文](readme.zh-Hans.md) | [日本語](readme.ja.md)

[Website](https://nexa.huanxiang.io/) · [Features](#features) · [Quick start](#quick-start) · [Documentation](#documentation) · [Releases](https://github.com/ame1973/nexa-home/releases)

</div>

![Nexa Home desktop launcher with example services](site/images/home-en.png)

## Features

- Organize services with favorites, categories, tags, batch changes and keyboard-friendly search; add from a searchable self-hosted app catalog with localized category descriptions and bundled logos.
- Choose from five layouts and palettes, backgrounds, glass effects and advanced CSS with safe recovery.
- Optionally monitor trusted HTTP(S) endpoints, inspect recent health events and configure notifications.
- Choose a public or private homepage, upload validated icons and export portable backups with images.
- Use 12 interface languages, including Arabic right-to-left, and install a home-screen shortcut without offline access or bypassing sign-in.

See the [user guide](docs/user-guide.md) for details and limitations. The [self-hosted service catalog guide](docs/service-catalog.md) explains its presets, source and maintenance.

## Quick start

For a **new installation**, use Docker Engine 28.0 or newer and the published Linux amd64/arm64 image. No Compose, source checkout, Node, Go or local build is needed. Run on the same host as your browser:

```sh
docker pull ghcr.io/ame1973/nexa-home:latest &&
docker network create nexa-home-net &&
docker run --pull never --detach --name nexa-home --restart unless-stopped \
  --network nexa-home-net \
  --publish 127.0.0.1:8080:8080 \
  --env NEXA_PUBLIC_ORIGIN=http://127.0.0.1:8080 \
  --env NEXA_ALLOW_HTTP_COOKIE=true \
  --volume nexa-home-data:/data \
  --read-only --tmpfs /tmp:rw,size=16m,noexec,nosuid,nodev,mode=1777 \
  --cap-drop ALL --security-opt no-new-privileges \
  --pids-limit 128 --memory 512m --stop-timeout 40 \
  --log-driver json-file --log-opt max-size=10m --log-opt max-file=3 \
  ghcr.io/ame1973/nexa-home:latest
```

Once `docker ps` shows the container is healthy, open **http://127.0.0.1:8080/setup** on that host. Read the one-time token locally with `docker logs nexa-home` and create your administrator. There is no default account or password. The token expires after 30 minutes; never share it or the startup logs.

> [!WARNING]
> This HTTP example is only for isolated loopback access. A browser on another device cannot use the host's `127.0.0.1`. Keep `nexa-home-net` dedicated to Nexa Home and trusted proxies: attached containers and Docker/host administrators can reach the backend. For remote access, configure HTTPS, the exact public origin and secure cookies; never expose this HTTP preset to the Internet. See [deployment](docs/deployment.md).

The `latest` tag can change; pulling it does not update an existing container automatically. The `nexa-home-data` volume persists your data and is **different** from the supplied Compose volume. Before switching or upgrading an existing installation, back it up, stop the old service and follow the [deployment](docs/deployment.md) and [backup guides](docs/backup-and-recovery.md). Never run two writers on one volume.

## Screenshots

| Manage your services                                                                | On your phone                                                                      |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| ![Nexa Home service management with example entries](site/images/management-en.png) | ![Nexa Home mobile launcher with example services](site/images/home-mobile-en.png) |

Screenshots show the real application with example services.

## Documentation

- [User guide](docs/user-guide.md) — services, languages, monitoring and usage limits.
- [Self-hosted service catalog](docs/service-catalog.md) — preset source, license labels and localized descriptions.
- [Deployment](docs/deployment.md) — Docker Compose, remote HTTPS, configuration and native executables.
- [Backup and recovery](docs/backup-and-recovery.md) — portable exports, stopped archives, upgrades and rollback.
- [Themes and advanced CSS](docs/themes.md) — appearance, custom styles and safe recovery.
- [Development and verification](docs/development.md) — source builds, tests and local browser checks.
- [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [HTTP API](api/openapi.yaml)

## License

Nexa Home is licensed under the [MIT License](LICENSE). Third-party dependencies retain their own licenses; preserve [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) when redistributing. The runtime image includes both files under `/usr/share/licenses/nexa-home/`. See [third-party license sources](licenses/readme.md).
