# Deployment

**English** | [繁體中文](zh-Hant/deployment.md) | [简体中文](zh-Hans/deployment.md) | [日本語](ja/deployment.md)

| Goal | Start here |
| --- | --- |
| Try Nexa Home on this computer | [Run the prebuilt image](#prebuilt-image-quick-start) |
| Keep a container running | [Docker run options](#docker-run-options) or [Compose quick start](#compose-alternative) |
| Configure Compose | [Image, environment and storage](#docker-compose) |
| Run a Linux binary | [Verify the download](#release-downloads-and-verification), then [run locally](#run-locally) |
| Connect from another device | [HTTPS and proxy trust](#https-and-proxy-trust) |
| Monitor containers across stacks | [Docker service health checks](#docker-service-health-checks) and [notifications](#optional-outage-notifications) |
| Update an installation | [Back up and plan the upgrade](backup-and-recovery.md#upgrade-protocol), then [replace the container](#updating-a-docker-run-installation) |
| Diagnose a problem | [Troubleshooting](#common-failures) |

## Prerequisites

- **Host.** Use Linux `amd64` (x86-64) or `arm64` (AArch64), or Docker running Linux containers.
- **Docker.** Use Engine 28.0 or newer for the loopback examples. Older engines may expose localhost ports to the same network segment. Upgrade or enforce network isolation independently.
- **Compose.** The Compose examples and tests require v2.24.4 or newer. The prebuilt image runs with Docker alone.
- **Storage.** Keep SQLite on private, writable, persistent local storage. Avoid NFS, SMB, synchronized folders and multi-writer volumes.
- **Remote access.** Use an HTTPS reverse proxy with a trusted certificate. Block direct backend access with a firewall.

Choose a published image or [build from source](development.md#build-from-source). Docker builds use BuildKit to fetch pinned Node and Go builder images. Local builds stay on your machine.

## Prebuilt image quick start

For a **new installation** on the same host as the browser, use a published Linux amd64/arm64 image that supports `serve-local` (older images do not). The image selects the host architecture automatically:

```sh
docker run -d --pull always \
  --name nexa-home \
  -p 127.0.0.1:8080:8080 \
  -v nexa-home-data:/data \
  ghcr.io/ame1973/nexa-home:latest \
  serve-local
```

`--pull always` fetches the current image before creating the container. `serve-local` fixes the default origin to `http://127.0.0.1:8080` and explicitly enables HTTP cookies without changing ordinary `serve` defaults. If an older image reports an unknown command, use a release that includes this mode or the hardened alternative below. The quick start uses Docker's default bridge: other containers on that network and Docker/host administrators can reach the backend even though its published host port is loopback-only.

Once the container has started, its readiness can be checked with the following command. If it is still starting, wait and retry:

```sh
docker exec nexa-home /nexa-home healthcheck
```

Open `http://127.0.0.1:8080/setup` on the **same host**. Read the one-time setup token only in your local terminal:

```sh
docker logs nexa-home
```

Do not publish startup logs or tokens. There is no default administrator/password. The token expires after 30 minutes; restarting an uninitialized service issues a new token.

This example explicitly enables HTTP cookies for **isolated loopback access only**. A browser on another device cannot reach the server's `127.0.0.1`. For remote access, use ordinary `serve`, configure the HTTPS proxy described below, set your exact HTTPS `NEXA_PUBLIC_ORIGIN` and `NEXA_ALLOW_HTTP_COOKIE=false`, and keep the backend private. Never expose the HTTP preset to the Internet.

For a different local host port, change the published port and set `NEXA_PUBLIC_ORIGIN` to the matching loopback HTTP origin. `serve-local` rejects non-loopback origins and trusted proxies; it defaults the native executable to a loopback listener. The image listens on container interfaces, so keep its published host port bound to loopback.

`nexa-home-data` is a named volume and persists `/data` when the container is replaced. This minimal example does not configure automatic restart or an extended stop timeout; see the hardened alternative below. The `latest` tag can move to a newer stable release; pulling it does not update an existing container automatically. Preserve the volume and take a [complete backup](backup-and-recovery.md) before changing versions or deployment methods. For controlled upgrades, select a reviewed release or an immutable reference from its verified `image-digest.txt`.

**Existing installations:** this fresh-install volume is different from the supplied Compose volume `nexa-home_nexa_data`. Before switching, take portable and complete stopped backups, stop the existing service, and identify its exact data volume. To reuse it, replace only the example's volume name with that verified name. Never run two writers against one volume. If an unexpected setup screen appears, stop and check the mount rather than initializing an empty installation.

## Docker run options

For a long-running local installation, use this hardened **alternative** to the quick start. It uses the image's ordinary `serve` command with explicit HTTP settings and also works with older images. Do not run both examples against the same data; when replacing an existing container, follow the update and backup guidance below.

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

The pull and network creation are chained before startup. `nexa-home-net` is a dedicated bridge: attach only Nexa Home and trusted proxies, because attached containers and Docker/host administrators can reach the backend. It does not restrict outbound health checks. If the network already exists, inspect its members and deliberately reuse a trusted dedicated network instead of creating or joining an unrelated one.

The options below can be adapted to the host, but changing them does not modify an existing container: back up the data and recreate the container using the [update procedure](#updating-a-docker-run-installation).

| Option | Purpose |
| --- | --- |
| `--pull never` | After the explicit pull succeeds, start the locally pulled image rather than implicitly pulling another one. |
| `--network nexa-home-net` | Connect to a dedicated bridge. Only trusted containers should join it; Docker/host administrators and connected containers can reach the backend. Outbound health checks are not restricted by this network. |
| `--publish 127.0.0.1:8080:8080` | Publish the port only on the Docker host's loopback address. Use Docker Engine 28.0 or newer as described above. |
| `NEXA_PUBLIC_ORIGIN` and `NEXA_ALLOW_HTTP_COOKIE` | Set the exact local browser origin and explicitly allow HTTP session cookies for this isolated example. Remote installations need HTTPS and secure cookies. |
| `--volume nexa-home-data:/data` | Persist application data independently of the container. Back up the volume before changing installations; do not run two writers on it. |
| `--read-only` and `--tmpfs /tmp:...` | Make the container root filesystem read-only and provide a temporary 16 MiB `/tmp`; the separate data volume remains writable. |
| `--cap-drop ALL` and `--security-opt no-new-privileges` | Drop Linux capabilities and prevent container processes from gaining additional privileges. |
| `--pids-limit 128` and `--memory 512m` | Limit container processes and memory. Adjust these values for the host and test operations such as imports after changing them. |
| `--restart unless-stopped` | Configure Docker to restart the container unless it was explicitly stopped. |
| `--stop-timeout 40` | Allow time for the application's 30-second HTTP shutdown drain before Docker forcibly stops the container. |
| `--log-driver json-file` and `--log-opt` | Configure the JSON log driver and rotate logs at the example size and file-count limits. Protect the logs because they may contain a setup token. |

See [HTTPS and proxy trust](#https-and-proxy-trust) for remote access and [storage and bind mounts](#storage-and-bind-mounts) for persistent storage choices.

## Updating a Docker run installation

Before updating, export a portable backup with images, take a complete stopped backup and record the existing image and container settings. Review the [upgrade protocol](backup-and-recovery.md#upgrade-protocol). For the container named `nexa-home`, pull the new image, stop the old container and give it a distinct name without deleting it:

```sh
docker pull ghcr.io/ame1973/nexa-home:latest &&
docker stop --time 40 nexa-home &&
docker rename nexa-home nexa-home-previous
```

If `nexa-home-previous` already exists, choose a different unused name; do not overwrite it. A failed pull leaves the old service running; failures after stopping leave it stopped. The explicit 40-second stop timeout lets the application drain requests even if the old container used the minimal example. Recreate the container using its original settings: for a basic local installation, use the quick-start command with `--pull never` instead of `--pull always` to reuse the image just pulled; for a hardened installation, use its `docker run` command and reuse the existing dedicated network. Preserve the **same verified data volume** and any customized HTTPS, origin, proxy and resource settings. Do not use the loopback HTTP preset for an existing remote deployment.

Check health, sign-in, settings, images and a fresh export before accepting the update. Keep the old container, image and off-volume backup until recovery has been verified. If the database schema advanced, rollback requires restoring the compatible pre-upgrade archive into separate storage; simply starting the old container against the migrated volume is not a rollback.

## Compose alternative

For a Compose-managed installation, download only the root [compose.yaml](../compose.yaml) and [.env.example](../.env.example) from the same reviewed repository revision into an empty directory. Neither file references a Dockerfile, source directory or another Compose file.

```sh
cp .env.example .env
docker compose up --detach --wait
docker compose exec -T nexa-home /nexa-home healthcheck
```

The copied preset is an explicit **isolated loopback HTTP exception**. Open `http://127.0.0.1:8080/setup` on the same host. Read the one-time setup token only in your local terminal:

```sh
docker compose logs nexa-home
```

Do not publish startup logs. There is no default administrator/password. A remote browser cannot use the host's loopback address. For remote access, configure the HTTPS proxy described below, set your exact HTTPS `NEXA_PUBLIC_ORIGIN` and `NEXA_ALLOW_HTTP_COOKIE=false`, and keep the backend private. Never expose the HTTP preset to the Internet.

The image defaults to `ghcr.io/ame1973/nexa-home:latest`, selecting the host's Linux architecture. `pull_policy: always` pulls the selected reference on `up`; it is not a background updater. For controlled upgrades, set `NEXA_IMAGE` in `.env` to a reviewed release reference or the full immutable index reference from `image-digest.txt`. Forks can set their own GHCR namespace. Shell variables take precedence over `.env`.

Both Compose variants intentionally use project `nexa-home` and volume `nexa-home_nexa_data`. Before switching an existing installation, take a backup, stop the old service, and preserve that project/volume; never run two writers against the same data. The same nonroot user, healthcheck, resource limits and runtime protections apply to both files. Do not use `docker compose down --volumes` during normal updates. Keep local `.env` settings out of Git.

## Release downloads and verification

[GitHub Releases](https://github.com/ame1973/nexa-home/releases) provides Linux amd64/arm64 executable archives, `SHA256SUMS` and `image-digest.txt`. Each archive includes the executable and original license notices. Download all four assets from the intended release into an empty directory. Set `VERSION` to the version of the downloaded release and choose the architecture, then verify and extract it:

```sh
VERSION=REPLACE_WITH_RELEASE_VERSION
ARCH=amd64
sha256sum --check SHA256SUMS
mkdir "nexa-home_${VERSION}_${ARCH}"
tar -xzf "nexa-home_${VERSION}_linux_${ARCH}.tar.gz" \
  -C "nexa-home_${VERSION}_${ARCH}"
"./nexa-home_${VERSION}_${ARCH}/nexa-home" version
```

Use `ARCH=arm64` for AArch64. Checksums detect corruption, not publisher identity through an independent signature; verify the repository and HTTPS origin. Set private data-directory and transport options from [native executable](#native-executable) before starting the executable.

To use an already published image with the source-build Compose file, set `NEXA_IMAGE` in ignored `deploy/.env` to the intended version or the exact reference in `image-digest.txt`, then pull and start it without rebuilding:

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml pull
docker compose --env-file deploy/.env -f deploy/compose.yaml \
  up --detach --no-build --pull always --wait
```

The image index selects the host's Linux architecture. Private packages require appropriate registry access; never put credentials in Compose, image URLs or public logs.

## Docker Compose

From the repository root:

```sh
cp deploy/.env.example deploy/.env
```

Edit `deploy/.env`. For production HTTPS, set your actual browser origin and keep insecure cookies disabled:

```dotenv
NEXA_IMAGE=nexa-home:local
NEXA_HOST_BIND=127.0.0.1
NEXA_HOST_PORT=8080
NEXA_PUBLIC_ORIGIN=https://home.example.com
NEXA_TRUSTED_PROXY_CIDRS=
NEXA_ALLOW_HTTP_COOKIE=false
NEXA_LOG_LEVEL=info
```

Replace `home.example.com` with your own domain. Leaving proxy trust empty is safe: the peer's address, rather than untrusted forwarded client addresses, is used. Configure a narrow actual peer CIDR only when you know the proxy topology.

Build and start:

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml up --detach --build --wait
docker compose --env-file deploy/.env -f deploy/compose.yaml ps
docker compose --env-file deploy/.env -f deploy/compose.yaml exec -T nexa-home /nexa-home healthcheck
```

The default named volume is `nexa-home_nexa_data`. Keep the same Compose project name across normal upgrades. A different `--project-name` intentionally creates different storage; an unexpected setup screen is a reason to stop and check the mount, not to overwrite or initialize an old installation.

Read the one-time setup token **locally**:

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml logs nexa-home
```

Startup logs contain a live credential before initialization. Do not paste them into an issue or public terminal recording. Open your configured HTTPS origin at `/setup`, create the administrator, then sign in. No default account/password exists. The token expires after 30 minutes; restarting an uninitialized service issues a new token.

The runtime is a scratch image: UID/GID `10001:10001`, private `/data`, no shell/Node/compiler/package manager, dropped capabilities, no-new-privileges and a read-only root filesystem. It includes the pinned Go builder's system CA bundle so optional HTTPS service checks can verify public certificates; private CAs must be explicitly trusted by the container. Never disable TLS verification. `/tmp` is a 16 MiB noexec/nosuid/nodev tmpfs. Compose provides a 512 MiB memory limit, 128-PID limit, bounded JSON logs and 40 seconds of stop grace for the application's 30-second drain. If you change deployment resources, test imports and graceful shutdown under the resulting limits.

For an HTTPS health endpoint signed by a private CA, a reviewed local Compose override can mount its **public CA certificate** beside the bundled roots; the file must exist and be readable by the container user. Never mount a CA private key, and trust only the intended CA:

```yaml
services:
  nexa-home:
    volumes:
      - type: bind
        source: ./my-service-ca.crt
        target: /etc/ssl/certs/private-service-ca.crt
        read_only: true
```

Do not add a Docker socket, privileged mode, host networking or unrelated host mounts. `docker compose exec ... sh` is not a maintenance interface; use `healthcheck`, `doctor` and the backup UI instead.

## Docker service health checks

The container's `/nexa-home healthcheck` checks Nexa Home's own `/readyz`. Service checks run inside Nexa Home too, so `localhost` and `127.0.0.1` point back to that container. If a LAN link works in your browser but times out in **Manage → Health overview**, check the network path from Nexa Home.

For separate Compose projects or Portainer stacks on one Docker host, you can connect trusted services to a shared bridge. Members can reach each other's listening ports, including the Nexa backend. Use a separate network for each trust group and keep the proxy network private. If Nexa already reaches the target, skip this setup.

Create the internal bridge once on the Docker host. In Portainer, the equivalent is **Networks → Add network** with the bridge driver and internal mode.

```sh
docker network create --driver bridge --internal nexa-monitor
```

Merge the following into the Nexa Home stack. Keep each service's existing networks. The examples include `default` because explicitly listing networks replaces the implicit default connection. The internal bridge provides no default route for outbound traffic.

```yaml
services:
  nexa-home:
    networks: [default, nexa-monitor]

networks:
  nexa-monitor:
    external: true
```

In the target stack, replace `app` with the actual service key and assign a unique alias on the shared network.

```yaml
services:
  app:
    networks:
      default: {}
      nexa-monitor:
        aliases: [photos-health]

networks:
  nexa-monitor:
    external: true
```

Apply both stacks and check membership with `docker network inspect nexa-monitor`. For running containers, you can also test with the following commands after substituting the actual container names. Manual connections belong to those containers. Save the network settings in both stack files to survive container replacement.

```sh
docker network connect nexa-monitor nexa-home
docker network connect --alias photos-health nexa-monitor photos-app
```

For a mapping of `19000:9000`, keep the browser link at `http://nas.example:19000/` and set the check URL to `http://photos-health:9000/health` if the app serves that endpoint on its container interface. Save and check the latest timestamp and HTTP status in **Health overview**. A DNS failure suggests a missing network or alias. For a timeout, check the listening address, internal port and firewall. Choose a path that returns a 2xx response to an unauthenticated GET within five seconds. A 302 to a login page counts as down.

## Optional outage notifications

In a build containing this feature, set `NEXA_NOTIFICATION_WEBHOOK` to a trusted receiver's complete HTTPS URL in the local environment file, then recreate the service. The root and source-build Compose files both pass this variable through. Leave it empty to disable notifications. Plain HTTP requires `NEXA_NOTIFICATION_ALLOW_HTTP=true` and is appropriate only on an isolated trusted network; it is independent of the HTTP cookie exception. Restart the standalone binary after changing its environment. Old releases do not gain this feature from configuration alone.

Treat the URL as a credential if its path or query contains a token. Keep `.env` private and out of Git; Docker administrators can inspect container environments, and rendered Compose configuration may disclose its values. Single-quote a value containing `$` in the Compose environment file. The webhook is not in the database, public API or portable backup. The complete URL, including path and query tokens, is sent to the configured receiver and may be recorded by its access logs or reverse proxy; restrict those logs and redact URLs in diagnostics. If header-only authentication is required, use a trusted adapter that holds the credential separately: Nexa Home does not add an authentication header. Never expose the URL in logs or screenshots.

Enable health checks on the services to monitor, then open **Manage → Notifications** to inspect delivery status and send a confirmed test. The receiver gets names and IDs of monitored services, including hidden ones. Use a trusted receiver and network egress controls; normal service links are never used as notification destinations.

In builds with notification debounce, set `NEXA_NOTIFICATION_FAILURE_THRESHOLD` and `NEXA_NOTIFICATION_RECOVERY_THRESHOLD` to whole numbers from 1 to 10 in the environment, then recreate the container or restart the binary. Both default to 1 and apply to every monitored service. An outage is confirmed after the configured consecutive failures; recovery is confirmed only after a confirmed outage and the configured consecutive successes. After the first observation, a threshold of 2 requires at least one more check interval; larger values add intervals and possible queue delays. A successful check resets a pending failure streak, and a failure resets a pending recovery streak. Monitoring restarts, configuration replacement and stale gaps reset pending streaks. Confirmation state is kept in memory; after restart, a continuing outage can produce another notification once confirmed. The homepage and health history still show individual checks. The administrator's confirmed notification state is not proof of delivery. Thresholds are environment settings and are not included in portable backups.

The webhook receives JSON via POST; for example:

```json
{
  "event": "down",
  "serviceId": "00000000-0000-4000-8000-000000000001",
  "serviceName": "Example service",
  "reason": "http",
  "httpStatus": 503,
  "occurredAt": "2026-01-01T00:00:00Z"
}
```

The event is `down`, `recovered`, or `test`; a test has null service, reason and HTTP status fields. The bounded reason is `http`, `timeout`, `dns`, `tls`, or `network`; HTTP status may be null. A recovery has no reason. No health URL, response body, browser cookie, Authorization or Referer is sent. The receiver must accept this JSON format; a service expecting a different payload requires a separate trusted adapter.

Delivery is best-effort, not an alarm system: a single worker sends at most one event per second, with a five-second timeout, no redirects, no proxy and no retries. TLS certificates are verified. The in-memory queue holds 128 waiting events plus one in progress; overflow is dropped and counted. Events and delivery status are lost on restart, and already queued events may still be sent after configuration changes. The latest result applies to any event, not necessarily the test; a 2xx response indicates only that the receiver responded successfully, not that downstream notifications arrived. Test requests are limited to one per 30 seconds. Monitor the receiver separately for important alerts.

## Isolated HTTP exception

For loopback testing, change the local environment file to:

```dotenv
NEXA_HOST_BIND=127.0.0.1
NEXA_HOST_PORT=8080
NEXA_PUBLIC_ORIGIN=http://127.0.0.1:8080
NEXA_TRUSTED_PROXY_CIDRS=
NEXA_ALLOW_HTTP_COOKIE=true
```

Recreate the service with the same `up` command and open `http://127.0.0.1:8080`. A browser on a different machine cannot reach the NAS's loopback address. For a deliberately isolated LAN installation, bind to the NAS's actual LAN address and set the matching `http://NAS-LAN-IP:port` origin. Restrict the port to that trusted LAN. **Never expose this HTTP exception to the Internet.** Do not weaken TLS checks for a certificate error; fix the certificate or trusted CA.

## HTTPS and proxy trust

The [NGINX site example](../deploy/nginx.conf.example) belongs inside an existing `http {}` context. Supply your certificate/key, replace the hostname, and adjust the loopback backend port if needed. The proxy terminates TLS; Nexa Home itself serves HTTP behind it.

The example:

- Preserves all paths and the original host, including a nondefault port.
- Replaces incoming forwarded client history at a single edge proxy.
- Allows the 16 MiB backup body, disables shared caching and avoids proxy body/response disk buffering.
- Allows a five-minute import response without replacing the application's own limits.
- Preserves the application's CSP and other security headers, and adds host-scoped HSTS. Enable HSTS only for a hostname you will keep on HTTPS; the example does not preload or include unrelated subdomains.

Configure HTTP-to-HTTPS redirection and certificate renewal in your existing proxy/NAS service. Publish at `/`, not `/nexa/`. Do not add a separate SPA fallback, static `/assets/` alias, shared API cache, permissive CORS headers, or CSP `unsafe-inline` scripts at the proxy.

`NEXA_PUBLIC_ORIGIN` must be the exact browser origin. Forwarded host/protocol headers never redefine it. A host reverse proxy talking through a Docker-published port may appear to the app as the Docker bridge gateway, not `127.0.0.1`. If accurate forwarded client addresses are required, determine the actual peer and trust its exact address or dedicated network. Never trust all addresses or unrelated containers. An empty trusted-proxy list is preferable to guessing.

## Install on a device

In a build containing the installation feature, open the configured HTTPS origin and choose **Install app** at the bottom of the page. If the browser does not provide an installation prompt, use its install or add-to-home-screen menu. On iPhone/iPad, open the page in Safari and choose Share → Add to Home Screen. Browser support and menu labels vary; loopback development may also be installable. The installed shortcut does not include a service worker or offline cache and never bypasses authentication. Older releases may not contain this feature.

## Storage and bind mounts

The named volume inherits the image's `10001:10001` ownership and `0700` directory mode. The application creates database/lock files as `0600` and refuses unsafe existing paths instead of silently chmod/chowning them.

If NAS tooling requires a bind mount, create a new dedicated directory first, owned by UID/GID `10001:10001`, mode `0700`. Do not recursively change ownership of an existing shared NAS directory. Use an override such as:

```yaml
services:
  nexa-home:
    volumes:
      - type: bind
        source: /absolute/private/path/nexa-data
        target: /data
        bind:
          create_host_path: false
```

A missing directory should fail, not become an automatically created root-owned `0755` path. Secure any existing database/asset files while the service is stopped and after taking a backup. Reject symlinks rather than using them as a data-directory shortcut. The same `/data` must never be opened by two applications or a running application plus offline doctor.

## Native executable

Run as a dedicated nonroot user who owns the private absolute data path. The executable embeds the SPA and uses one SQLite connection; there is no Node service or separate static web server. See [development](development.md#build-from-source) to build it from source.

### Run locally

For an isolated loopback installation, this example uses the source-built executable from the repository root. If using a release archive, replace `./bin/nexa-home` with the path to its extracted executable:

```sh
NEXA_LISTEN=127.0.0.1:8080 \
NEXA_DATA_DIR="$PWD/data" \
NEXA_PUBLIC_ORIGIN=http://127.0.0.1:8080 \
NEXA_ALLOW_HTTP_COOKIE=true \
./bin/nexa-home
```

Open `http://127.0.0.1:8080/setup`. The startup log contains a one-time setup token, valid for 30 minutes. Paste it into the masked setup field, choose a username, and create a unique 12–128-character password. Setup never creates a default account or password. After initialization, sign in to manage services.

HTTP session cookies are an explicit exception for an isolated trusted LAN or loopback testing. Do not expose this configuration to the Internet. For remote access, use HTTPS at a reverse proxy, set the exact public origin, and leave `NEXA_ALLOW_HTTP_COOKIE=false`. Nexa Home itself listens over HTTP behind that proxy.

The setup token is printed only to local startup output, including when the configured log level is `error`. Treat startup logs as sensitive. It is never returned by an HTTP endpoint. Restarting an uninitialized instance issues a new token; initialized instances do not issue setup tokens. Stop the process with SIGTERM or Ctrl+C. It drains HTTP work, closes pending imports and storage, then releases exclusive ownership of its data directory.

### Configuration

| Variable                               | Default        | Meaning                                                                                 |
| -------------------------------------- | -------------- | --------------------------------------------------------------------------------------- |
| `NEXA_LISTEN`                          | `0.0.0.0:8080` | HTTP listen address, including a port from 1 to 65535                                   |
| `NEXA_DATA_DIR`                        | `/data`        | Absolute path to private, persistent local storage                                      |
| `NEXA_PUBLIC_ORIGIN`                   | unset          | Exact browser origin, such as `https://home.example.com`; required with trusted proxies |
| `NEXA_TRUSTED_PROXY_CIDRS`             | empty          | Comma-separated proxy peer networks; trust only your actual reverse proxy               |
| `NEXA_ALLOW_HTTP_COOKIE`               | `false`        | Permit insecure cookies only for explicitly isolated HTTP use                           |
| `NEXA_NOTIFICATION_WEBHOOK`            | empty          | Optional trusted HTTPS webhook; its URL may contain a secret                            |
| `NEXA_NOTIFICATION_ALLOW_HTTP`         | `false`        | Permit HTTP webhooks only on an isolated trusted network                                |
| `NEXA_HEALTH_CONCURRENCY`              | `16`           | Concurrent scheduled health probes (1–64); up to four manual tests run separately. Debug logs include queue delay and probe duration. |
| `NEXA_LAN_CIDRS` | — | Signed-in automatic LAN selection, comma-separated CIDRs |
| `NEXA_NOTIFICATION_NTFY` | — | Trusted ntfy topic URL |
| `NEXA_NOTIFICATION_DISCORD` | — | Discord webhook URL |
| `NEXA_BACKUP_SCHEDULE` | — | Portable backup period |
| `NEXA_BACKUP_KEEP` | `7` | Snapshots per period type (1–100) |
| `NEXA_BACKUP_DIR` | `/data/backups` | Absolute path inside the container |
| `NEXA_NOTIFICATION_FAILURE_THRESHOLD`  | `1`            | Consecutive failures required to confirm an outage, from 1 to 10                        |
| `NEXA_NOTIFICATION_RECOVERY_THRESHOLD` | `1`            | Consecutive successes required to confirm recovery, from 1 to 10                        |
| `NEXA_LOG_LEVEL`                       | `info`         | `debug`, `info`, `warn`, or `error`                                                     |
| `TZ`                                   | host setting   | Does not change log timestamps; logs are always UTC                                     |

Portable snapshots are off by default. Set `NEXA_BACKUP_SCHEDULE` to `daily`, `weekly` (Monday) or `monthly` (first day). The server checks at startup and every ten minutes, writing once per current UTC period after setup. It validates the export including images and compares the file bytes before publication. Use a dedicated private directory (0700) on a writable volume supporting hard links. Files are unencrypted. Reserve the `nexa-auto-<period>-YYYYMMDD.json` names for this instance. Keep an independent off-host copy and a stopped archive for full recovery. The admin backup page shows the schedule and status. The first failure in a series emits `backup_failed`.

All configured receivers get the same events, including tests and hidden services. Use a private ntfy topic and protect webhook URLs. Delivery reports failure if any destination fails. The automatic link option uses the client IP after trusted proxy processing. No matching network selects WAN. Missing alternatives fall back to the primary link.

Use the public origin without an application path or query. Proxy deployments must publish the application at the origin root. Forwarded host/protocol headers do not change the application's trusted origin. Client IP forwarding is honored only through the configured trusted proxy suffix; trusting every address is rejected. There is no permissive CORS configuration.

### Data ownership

The process user must own the data directory. Use private permissions: `0700` for directories and `0600` for database/lock files. Existing group/other-accessible paths, symlinks for application data paths, and multiply linked lock files are rejected rather than silently changing permissions.

The directory contains `nexa.db` and its SQLite WAL/shared-memory files while in use, `assets/` containing validated, content-addressed images, and `.nexa.lock` for exclusive process ownership. Only one application or offline maintenance command may own a data directory. Do not delete the lock file to bypass an ownership error; the process lock is automatically released on exit. Use a local filesystem, not a live synchronized SQLite file or a shared multi-writer NAS mount.

### Health and maintenance

```sh
NEXA_LISTEN=127.0.0.1:8080 ./bin/nexa-home healthcheck
```

`/healthz` is process liveness; `/readyz` checks database readiness. Neither exposes configuration or setup credentials. `healthcheck` calls the local configured listener with a three-second timeout, without environment proxies or redirect following. It does not probe stored service URLs.

Stop the server before checking a data directory:

```sh
NEXA_DATA_DIR="$PWD/data" ./bin/nexa-home doctor
```

Doctor checks the known schema, SQLite integrity, foreign keys, stored icon and background hashes/metadata, and image validity. It does not create an administrator, initialize a nonexistent database, or collect orphan files.

## Verification and troubleshooting

### Common failures

- **Setup appears after restart:** check the exact project/volume/data path. Preserve the old volume and stop before initializing a mistaken fresh one.
- **Ownership error:** use the intended UID and private modes on the dedicated stopped data directory. Never use `chmod 777` or delete `.nexa.lock` as a workaround.
- **Login does not persist:** verify HTTPS, origin and cookie policy. Do not turn on insecure cookies on a public endpoint.
- **403 on mutations:** check the exact external origin, root-path proxying, active session/CSRF and client clock. Do not disable origin checks.
- **Unhealthy/unknown schema:** inspect local restricted logs, stop the service and run offline doctor. Do not reset or overwrite the database.
- **Trivy exits nonzero:** retain the current JSON report and assess the actual finding; when available, the scan also prints that report on failure. The old version-specific OpenPGP exception has been retired, and the current policy has no vulnerability exceptions. See [SECURITY.md](../SECURITY.md); do not suppress findings merely to make the gate pass.

### Container verification

```sh
# Build only the host's native architecture for the publication-format tests.
docker buildx build --load --output type=docker,oci-mediatypes=true \
  --provenance=false --file deploy/Dockerfile --tag nexa-home:local .
NEXA_TEST_IMAGE=nexa-home:local npm run test:container
NEXA_TEST_IMAGE=nexa-home:local npm run scan:image
```

Container tests require the Node.js version in [package.json](../package.json), locked npm dependencies, Docker/Compose, tar and OpenSSL. They create only isolated, uniquely named local projects, consume startup credentials in memory, and remove their own resources. They test real setup/login, icons/catalog, portable restore, replacement containers, stopped archive recovery to fresh storage, permissions, health, sessions and offline doctor. HTTPS validation uses a private test CA, not disabled TLS verification. A second test uses pinned official registry/Buildx images on the daemon's loopback network to exercise actual image save/load/push, OCI release annotations and exact `latest` promotion. It writes only to a temporary local registry, needs no registry credentials and mounts no daemon socket into a helper.

To build a local dual-architecture index without publishing:

```sh
docker buildx build --platform linux/amd64,linux/arm64 --load \
  --output type=docker,oci-mediatypes=true --provenance=false \
  --file deploy/Dockerfile --tag nexa-home:local .
```

The publication-format roundtrip requires Docker's containerd image store to retain OCI media types; CI enables it automatically. Classic storage remains usable for ordinary single-platform runtime builds, but not this OCI publication-format gate. Multi-platform `--load` also requires containerd storage. Cross-compilation alone is not runtime acceptance: run `NEXA_TEST_IMAGE=nexa-home:local NEXA_TEST_PLATFORM=linux/arm64 npm run test:container` on an ARM64-capable engine. The optional `NEXA_TEST_QEMU=/absolute/path/to/qemu-aarch64` test setting mounts a user-mode interpreter read-only and prefixes the test entrypoint/healthcheck; it never enables privileged mode or registers host binfmt. The interpreter is not shipped in the image. CI defines native amd64 and arm64 jobs; merely having a workflow file does not mean a hosted run occurred.

Use [backup, upgrade and recovery](backup-and-recovery.md) before changing data paths, images or schemas. Never run a global Docker prune as an application maintenance step.
