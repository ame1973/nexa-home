# Backup, upgrade and recovery

**English** | [繁體中文](zh-Hant/backup-and-recovery.md) | [简体中文](zh-Hans/backup-and-recovery.md) | [日本語](ja/backup-and-recovery.md)

[Export settings](#portable-export-and-restore) · [Archive all data](#complete-stopped-docker-archive) · [Recover Docker run](#recover-a-docker-run-installation) · [Recover Compose](#recover-a-compose-installation) · [Upgrade](#upgrade-protocol) · [Roll back](#rollback) · [Lost password](#credential-loss-and-incident-recovery)

Keep an encrypted copy outside the application data directory and another copy outside the NAS. Choose a retention period and test recovery regularly in separate storage.

## Two different backup types

| Type                          | Contains                                                                          | Credentials and sessions                                                         | Intended use                                                       |
| ----------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Portable JSON with images     | Services, categories, tags, appearance, validated icons and the shared background | Excluded; the destination administrator/sessions/audit/rate limits are preserved | Configuration recovery and migration to a fresh administrator      |
| Complete stopped data archive | SQLite database, any WAL/shared-memory files, assets and lock inode contents      | Includes password/session digests, audit and rate-limit state                    | Exact installation recovery with compatible software and ownership |

Neither backup includes your Compose environment, reverse-proxy configuration or TLS keys. Protect those separately and record the reviewed image/source version. Backups contain private URLs and names; do not attach them to a public issue. The application does not encrypt exports or archives for you.

## Portable export and restore

1. Sign in and open **Manage → Backup**.
2. Leave **Include icons and site background** enabled and export. A metadata-only export is not restorable if it still references omitted icons or the background.
3. Protect the downloaded UTF-8 JSON and copy it off the application/NAS storage.

### Validate and restore

> [!WARNING]
> Restore only trusted backups. Once a version 3 or 4 restore succeeds, the server schedules enabled checks, including those for hidden services. Review the targets and [network access](../SECURITY.md#content-and-network-boundaries) before confirming. Validation alone makes no requests to those targets.

1. For a recovery test, create a fresh instance with separate storage, complete protected setup with a new administrator, and sign in.
2. Select the JSON and validate it. In builds with the expanded preview, review the counts, access mode at validation and after restore, and every enabled health-check target, including hidden services. Review the settings-change warning, acknowledge replacement, and commit once.
3. Verify service links, favorites/order, categories/tags, appearance, visibility/private mode and icon display. Cards use the primary link unless an authenticated administrator selects the LAN/WAN browser mode; missing alternatives fall back to primary. Exporting links does not enable automatic network detection.

Validation/preview does not replace data or contact the backup's health targets. The current access mode is a snapshot taken at validation and may change before the commit; the restored mode comes from the validated backup. The target list is available only to the administrator and can contain private addresses; do not share it. Its token is session-bound, valid for five minutes and consumed by a commit attempt even if that attempt fails. Validate again before retrying. A successful restore preserves validated globally unique UUIDv4 IDs and positions, refreshes timestamps/revision, and preserves the destination administrator, sessions, audit and rate limits. Existing settings drafts may conflict afterward and must be explicitly reloaded.

Restoring appearance can change public/private mode and visibility. Check the warning and verify the resulting exposure before opening the instance to visitors. Private mode is not backup encryption.

### Export reminders and limits

In builds with backup reminders, **Manage → Dashboard** and **Backup** show the time when this browser last started downloading a configuration export with images; after 30 days they suggest another export. Exports without images do not update the reminder. The browser stores only a local timestamp, not backup contents, and other browsers or devices have independent reminders. Clearing browser storage removes the record; unavailable storage, a damaged value or a future clock value produces an unknown reminder. The reminder does not verify that the download completed, the file is restorable, encrypted or stored off-site, and it does not cover complete stopped data archives. Maintain and test your own backup schedule.

In builds with portable-capacity reporting, **Manage → Backup** shows the current encoded size and remaining space for a complete export, including all stored icons and the shared background. It warns at 90% usage. This is a snapshot, not reserved space or proof that a backup file is valid; another session can change it before the next write. The transactional limit remains authoritative.

| Resource | Limit |
| --- | --- |
| Complete export | 16 MiB including base64 expansion of icons and background |
| Services, categories and tags | 5,000 each |
| Icons | 1,024 total, 1 MiB each |
| Shared background | 4 MiB, 4,096 pixels per side, 8,847,360 pixels total |
| Position | 0–2,147,483,647 |

Writes enforce the budget transactionally. An overflow returns `409 LIMIT_EXCEEDED` and rolls back the change. Recover missing images, unsafe content or unsupported versions from a trusted source. Rewriting damaged JSON can hide duplicate keys.

### Backup versions and appearance

New exports use backup version 4 and include health-check configuration, shared palette/layout/background, custom token definition and advanced CSS; browser-only preferences, personal background images, library entries, health results and notification pauses remain excluded. Restoring clears active pauses; stopped archives include them. Versions 1–3 still import; versions 1 and 2 have health checks disabled, and version 1 also defaults missing style extensions to Future Glass without CSS. Older styles retain their corresponding legacy layout. Review imported CSS as trusted presentation: it may hide controls or change accessibility, even though CSP still blocks external resources and inline/eval scripts. `/?appearance=safe` disables custom styling and background images without bypassing authentication or changing saved data; see [themes and recovery](themes.md). Do not relabel a version 4 backup for an older application.

## Complete stopped Docker archive

**Never copy only a live `nexa.db`, or omit live WAL files.** Use portable export while running, or stop the application and copy the complete data directory. Do not delete the lock file: stopping releases its kernel lock without unlinking the inode.

For the `docker run` quick start, use the named container `nexa-home`. If you chose another name, substitute that exact container name. The examples require a POSIX shell and `sha256sum` (install GNU coreutils where it is not available):

```sh
set -eu
umask 077
backup_dir=$(mktemp -d "$HOME/nexa-backup.XXXXXXXX")
docker stop --time 40 nexa-home
test "$(docker inspect --format '{{.State.ExitCode}}' nexa-home)" = 0
docker inspect --format '{{.Image}}' nexa-home > "$backup_dir/image-id.txt"
docker cp --archive nexa-home:/data/. - > "$backup_dir/data.tar"
(cd "$backup_dir" && sha256sum data.tar image-id.txt > data.tar.sha256)
docker start nexa-home
printf 'Private backup directory: %s\n' "$backup_dir"
```

The 40-second stop timeout allows requests to drain even for the minimal quick start. The restart is asynchronous; check readiness before returning the instance to use. The backup records the container's immutable local image ID. Separately retain the matching registry digest or image archive: the ID alone cannot retrieve a missing image, and `latest` may move. For a Compose-managed installation, use the standard project and local environment file instead. Run from the checkout root. `c` is only a shell convenience function, not an application command:

```sh
set -eu
c() { docker compose --env-file deploy/.env -f deploy/compose.yaml "$@"; }
umask 077
backup_dir=$(mktemp -d "$HOME/nexa-backup.XXXXXXXX")
c stop nexa-home
container=$(c ps --all --quiet nexa-home)
test -n "$container"
docker cp --archive "${container}:/data/." - > "$backup_dir/data.tar"
(cd "$backup_dir" && sha256sum data.tar > data.tar.sha256)
c up --detach --no-build --pull never --wait
printf 'Private backup directory: %s\n' "$backup_dir"
```

The archive stream preserves numeric ownership and private modes without extracting credential material into a public host directory. Keep the directory `0700`, files `0600`, encrypt the off-host copy, and retain the checksum separately where practical. A checksum detects corruption; it is not authenticity protection against an attacker who can replace both files.

If a command fails, the sequence stops; the source may intentionally remain stopped. Inspect the error and decide when to restart it. Do not initialize another service on the same data directory or use a global prune to troubleshoot.

For native operation, stop the process gracefully and archive the **entire** private data directory as its owner, preserving numeric ownership and modes. If moving between native and Docker ownership, prefer portable JSON. A complete archive retains the original UID; do not solve a mismatch with world-writable permissions.

## Recover an archive into separate storage

Do not experiment on the only production copy. Keep the source volume and archive untouched. Use the exact compatible image/source version recorded with the backup; an older executable refuses an unknown newer schema rather than downgrading it.

### Recover a Docker run installation

Set `backup_dir` to the absolute path of a backup made with the Docker run procedure above. Verify both checksums and use the recorded local image ID, not the potentially newer `latest` tag. If that image is missing, first recover it from the separately retained registry digest or image archive and verify its ID. Create a new uniquely named recovery volume and a stopped offline doctor container, and restore only into that fresh volume:

```sh
set -eu
backup_dir=/absolute/private/backup-directory
(cd "$backup_dir" && sha256sum -c data.tar.sha256)
IFS= read -r image < "$backup_dir/image-id.txt"
case "$image" in sha256:*) ;; *) printf 'Invalid recorded image ID.\n' >&2; exit 1 ;; esac
docker image inspect "$image" >/dev/null
recovery_volume="nexa-recovery-$(date -u +%Y%m%d%H%M%S)-$$"
recovery_doctor="${recovery_volume}-doctor"
if docker volume inspect "$recovery_volume" >/dev/null 2>&1; then
  printf 'Recovery volume already exists; choose a new name.\n' >&2
  exit 1
fi
docker create --pull never --name "$recovery_doctor" --network none \
  --volume "$recovery_volume:/data" "$image" doctor
docker cp --archive - "$recovery_doctor:/data" < "$backup_dir/data.tar"
docker start --attach "$recovery_doctor"
```

After doctor succeeds, create a dedicated bridge network and start an isolated recovery instance on an unused loopback port. Do not attach unrelated containers; Docker/host administrators and attached containers can reach the backend directly. Enabled health checks in the restored data resume and can contact their configured targets; an archived notification pause may have expired and trigger an earlier check and notification. Review the backup and restrict network access before starting it:

```sh
docker network create "${recovery_volume}-net" &&
docker run --pull never --detach --name "${recovery_volume}-app" \
  --network "${recovery_volume}-net" \
  --publish 127.0.0.1:18081:8080 \
  --env NEXA_PUBLIC_ORIGIN=http://127.0.0.1:18081 \
  --env NEXA_ALLOW_HTTP_COOKIE=true \
  --volume "$recovery_volume:/data" \
  --read-only --tmpfs /tmp:rw,size=16m,noexec,nosuid,nodev,mode=1777 \
  --cap-drop ALL --security-opt no-new-privileges \
  --pids-limit 128 --memory 512m --stop-timeout 40 \
  --log-driver json-file --log-opt max-size=10m --log-opt max-file=3 \
  "$image"
```

Open `http://127.0.0.1:18081` on the same host and sign in with the **archived** administrator credentials. Verify the catalog, settings, images, a fresh export and a normal mutation. A complete archive preserves initialization and must not issue a new setup token. Before promoting the recovered data, stop both the recovery and production instances, restore the production HTTPS/origin/cookie settings, and preserve the old volume. Never run two writers against the same data. Keep the recovery volume and containers until independent backups and the new installation are verified; cleanup is a separate explicit decision.

### Recover a Compose installation

1. Verify the trusted archive checksum from its directory:

   ```sh
   cd /absolute/private/backup-directory
   sha256sum -c data.tar.sha256
   ```

2. Return to the source checkout. Copy the environment file to ignored `deploy/.env.recovery`. Edit it for isolated recovery: loopback binding, an unused port such as `18081`, exact origin `http://127.0.0.1:18081`, no trusted proxies, and the explicit local HTTP-cookie exception. Keep it off the Internet. Select the compatible locally built image.

3. Choose a new, never-used project name and verify it has no containers or volumes. Keep that name for every recovery command:

   ```sh
   set -eu
   recovery_project="nexa-recovery-$(date -u +%Y%m%d%H%M%S)-$$"
   existing_containers=$(docker ps -aq --filter "label=com.docker.compose.project=$recovery_project")
   existing_volumes=$(docker volume ls -q --filter "label=com.docker.compose.project=$recovery_project")
   test -z "$existing_containers"
   test -z "$existing_volumes"
   r() { docker compose --project-name "$recovery_project" --env-file deploy/.env.recovery -f deploy/compose.yaml "$@"; }
   r create --no-build --pull never nexa-home
   target=$(r ps --all --quiet nexa-home)
   test -n "$target"
   ```

4. Restore only into this fresh stopped container/volume. Set `backup_dir` to the absolute verified private backup path:

   ```sh
   docker cp --archive - "${target}:/data" < "$backup_dir/data.tar"
   r run --rm --no-deps nexa-home doctor
   r up --detach --no-build --pull never --wait
   ```

5. Open the isolated recovery origin and sign in with the **archived** administrator credentials. A complete archive preserves initialization and sessions; it must not issue a new setup token. Verify all icons, catalog/order/visibility/settings, a new portable export, and a normal mutation. Doctor checks known schema, SQLite integrity, foreign keys and stored icon bytes; it neither resets credentials nor collects orphans.

6. Before promotion, stop recovery and the production instance. Restore production HTTPS/origin/cookie settings. Either perform another complete stopped copy into a new production volume, or explicitly switch the production mount to the verified recovered volume. Preserve the old volume. Never run the staging and production applications against the same data simultaneously. Keep the chosen mount/project mapping in your protected deployment configuration.

A mount-switch override can name the verified recovered volume as **external**, so production Compose does not own or delete it:

```yaml
services:
  nexa-home:
    volumes:
      - recovered_data:/data
volumes:
  recovered_data:
    external: true
    name: REPLACE_WITH_THE_VERIFIED_RECOVERY_VOLUME_NAME
```

Store local overrides under ignored `.local/` and include them consistently in subsequent Compose commands. The recovery project and its volume must remain preserved while production uses that external volume. Do not run `down --volumes` on either project during this retention period. Once independent backups and the new production instance are verified, any cleanup is a separate explicit operator decision on exact known resources, never a query-selected bulk deletion.

## Upgrade protocol

1. Review release notes and supported architectures/schema changes. Pin a reviewed source revision or verified image; do not use an unreviewed floating image.
2. Export a full portable JSON with icons. Take a complete stopped archive and record the exact old image/source and deployment configuration.
3. Build the target version locally, or obtain a separately verified release artifact. Preserve the data volume, project name, origin, proxy trust and private ownership.
4. Start one target instance with the preserved volume. Startup serializes migration with the data lock, checks the known schema and takes a safe pre-migration snapshot before forward migrations. Such an on-volume snapshot is not a substitute for the off-volume backup and its matching assets.
5. Check readiness, version, restricted logs, login, public/private behavior, icons and a fresh export. Confirm a graceful stop/start preserves data and expected sessions.
6. Keep the previous backup/image until the new version is accepted. Do not discard evidence after only a successful healthcheck.

### Rollback

For rollback, first stop the target. Use an older executable only with a schema it supports. If the schema advanced, recover the **pre-upgrade complete backup** into separate storage with its compatible old image, verify it, then switch mounts while both instances are stopped. Never force `user_version`, edit the initial migration or overwrite only the database while leaving mismatched assets.

### Database migrations and snapshots

When upgrading an existing database from schema 1–7 to 8, startup writes and syncs a private snapshot before migration. The file name records both versions. Earlier builds used their own target version.

| Starting schema | First migration | Snapshot for this build |
| --- | --- | --- |
| 1 | `002_themes.sql` adds theme columns | `nexa.pre-migration-v1-to-v8.db` |
| 2 | `003_service_health.sql` adds monitoring | `nexa.pre-migration-v2-to-v8.db` |
| 3 | `004_appearance.sql` adds layouts and backgrounds | `nexa.pre-migration-v3-to-v8.db` |
| 4 | `005_health_history.sql` adds health events | `nexa.pre-migration-v4-to-v8.db` |
| 5 | `006_service_order.sql` indexes global service order | `nexa.pre-migration-v5-to-v8.db` |
| 6 | `007_notification_maintenance.sql` adds notification pauses and reconciles both schema 6 histories | `nexa.pre-migration-v6-to-v8.db` |
| 7 | `008_health_metrics.sql` adds hourly probe metrics | `nexa.pre-migration-v7-to-v8.db` |

- **Storage.** The snapshot includes committed WAL data and sensitive authentication state. Keep the complete pre-upgrade archive off the volume for rollback, including matching icons.
- **Blocked startup.** A pending migration stops if the snapshot already exists. Stop the service, investigate the failure and move that exact snapshot to private backup storage before retrying. Preserve the only recovery copy.
- **Other starts.** Fresh installs and restarts after migration skip the snapshot. `doctor` opens supported schemas read-only. Startup rejects invalid or newer schemas before changing the journal.

## Credential loss and incident recovery

There is no default password, email reset or unauthenticated reset endpoint. If the administrator password is lost, keep the old installation intact, create a new private data directory/volume, complete protected setup, and import the latest **portable** backup. That intentionally installs a new administrator while recovering configuration. A complete stopped archive instead restores the old account/password digest; cloning it does not reset an unknown password. Without a usable portable backup, there is no supported automated credential-reset workflow; preserve the data and seek a trusted maintainer's offline assistance rather than deleting tables or data.

For suspected compromise, isolate access, preserve a stopped forensic copy and protected logs, then use a clean host/image and trusted backup. Rotate the administrator password to revoke all sessions and inspect service URLs, visibility, icons and proxy settings before reopening access. Infrastructure copies can restore old session digests, so password rotation is important after incident recovery. Rotate any unrelated NAS/service credentials exposed in private URLs outside Nexa Home as well.

A corrupt or unsafe directory should fail closed. Keep the archive and logs private, run doctor only offline, and restore a known-good copy into new storage. Do not hide corruption with `chmod 777`, disable file locks, edit schema versions, skip TLS verification or delete the only backup.
