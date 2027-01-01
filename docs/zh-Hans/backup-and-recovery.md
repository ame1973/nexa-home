# 备份、升级与恢复

[English](../backup-and-recovery.md) | [繁體中文](../zh-Hant/backup-and-recovery.md) | **简体中文** | [日本語](../ja/backup-and-recovery.md)

[导出设置](#便携式导出与恢复) · [完整归档](#停机后创建完整-docker-归档文件) · [恢复 Docker run](#恢复-docker-run-安装) · [恢复 Compose](#恢复-compose-安装) · [升级](#升级流程) · [回滚到旧版](#回滚到旧版) · [遗失密码](#登录凭证遗失与安全事件恢复)

请在应用程序数据目录外保留一份加密副本，并在 NAS 以外另存一份。依数据需求设置保留期限，定期在独立存储空间测试恢复。

## 两种不同的备份

| 类型                   | 包含内容                                                           | 登录凭证与会话                                 | 适用情境                               |
| ---------------------- | ------------------------------------------------------------------ | -------------------------------------------------- | -------------------------------------- |
| 包含图片的便携式 JSON  | 服务、分类、标签、外观、经验证的图标与共享背景                     | 不包含；保留目标端管理员／会话／审核／速率限制 | 配置恢复，以及迁移至新管理员           |
| 停机后的完整数据归档文件 | SQLite 数据库、任何 WAL／共享内存文件、图标资源与锁定 inode 内容 | 包含密码／会话摘要、审计记录与速率限制状态         | 使用兼容软件与所有权，精确恢复整个安装 |

两种备份都不包含 Compose 环境、反向代理设置或 TLS 私钥。请另行保护这些数据，并记录经审查的镜像／源代码版本。备份含有私人网址与名称，不应附加到公开 issue。应用程序不会替导出文件或归档文件加密。

## 便携式导出与恢复

1. 登录并打开「管理 → 备份」（Manage → Backup）。
2. 保持启用「包含图标与站点背景图片」（Include icons and site background）后导出。只有元数据的导出，若仍引用被缺失的图标或背景，便不可恢复。
3. 保护下载的 UTF-8 JSON，并复制至应用程序／NAS 存储空间以外。

### 验证与恢复

> [!WARNING]
> 请只恢复可信任的备份。版本 3 或 4 恢复成功后，服务器会调度运行已启用的健康检查，包含隐藏服务。确认前请检查目标与[网络访问权](../../SECURITY.zh-Hans.md#内容与网络边界)。单纯验证不会连接至这些目标。

1. 测试恢复时，以独立存储空间创建新实例，完成受保护的新管理员设置并登录。
2. 选择 JSON 并验证。使用包含扩充预览的构建时，请检查数量、验证时及恢复后的访问模式，以及所有已启用的健康检查目标（包含隐藏服务）。检查设置更改警告，确认取代后提交一次。
3. 验证服务链接、收藏／顺序、分类／标签、外观、可见性／私有模式与图标显示。卡片默认打开主要链接。已登录的管理员可在浏览器选择 LAN／WAN 模式，缺少备用链接时仍使用主要链接。导出链接不会启用网络自动检测。

验证／预览不会取代数据，也不会连接至备份中的健康检查目标。目前访问模式是验证时的快照，提交前可能更改；恢复后的模式来自已验证的备份。目标清单仅供管理员查看，可能包含私人地址，请勿分享。令牌绑定会话，有效期五分钟，而且提交尝试即会消耗令牌，即使提交失败也一样。重试前请重新验证。成功恢复会保留经验证、全局唯一的 UUIDv4 ID 与排序位置，更新时间戳／修订版本，并保留目标端管理员、会话、审计记录与速率限制。既有设置草稿之后可能冲突，必须明确重新加载。

恢复外观可能改变公开／私有模式与可见性。对访客开放前，请检查警告并验证实际暴露内容。私有模式不等于备份加密。

### 导出提醒与容量限制

使用包含备份提醒的构建时，「**管理 → 总览**」与「**备份**」会显示此浏览器上次开始下载含图片配置导出的时间；满 30 天后会建议重新导出。不含图片的导出不会更新提醒。浏览器只在本地存储时间戳，不保存备份内容；其他浏览器或设备各自独立。清除浏览器数据会移除记录；存储空间不可用、数值损坏或时间在未来时，提醒会显示未知。此提醒无法验证下载完成、文件可恢复、已加密或已有异地副本，也不涵盖停机后的完整数据归档。请自行安排并测试备份。

使用包含便携式容量提示的构建时，「**管理 → 备份**」会显示完整导出的目前编码大小与剩余空间，包含所有已保存图标与共享背景。使用量达 90% 时会显示警告。这是快照，不会保留空间，也不代表备份文件已通过验证；另一个会话可能在下次写入前更改数据。事务内的上限检查仍是最终依据。

| 项目 | 上限 |
| --- | --- |
| 完整导出 | 16 MiB，包含图标与背景展开为 base64 后的大小 |
| 服务、分类、标签 | 各 5,000 条 |
| 图标 | 共 1,024 个，每个 1 MiB |
| 共享背景 | 4 MiB，每边 4,096 像素，总计 8,847,360 像素 |
| 排序位置 | 0 至 2,147,483,647 |

写入时会在事务内检查容量。超限会返回 `409 LIMIT_EXCEEDED` 并取消整笔更改。若缺少图片、内容不安全或版本不受支持，请从可信任的来源获取有效副本。重新串行化损坏的 JSON 可能会隐藏重复的键。

### 备份版本与外观

新的导出使用备份版本 4，包含健康检查设置、共享色盘／布局／背景、自定义色彩定义与高级 CSS；仅属于浏览器的偏好、个人背景图片、主题库项目及健康检查结果仍不包含在内。便携式备份不包含通知暂停设置，恢复时会清除现有暂停。停机完整归档会保留暂停。版本 1–3 仍可导入；版本 1 与 2 不含健康检查，版本 1 缺少风格扩充时，也会使用未来玻璃且不应用 CSS。较旧风格会保留原本对应的布局。导入的 CSS 必须作为可信任外观内容审查：即使 CSP 仍阻挡外部资源与行内／eval 脚本，它仍可能隐藏控件或改变无障碍体验。`/?appearance=safe` 可禁用自定义样式与背景图片，但不绕过登录或更改已保存数据，详见[主题与恢复](themes.md)。不可只修改版本标记，就将版本 4 备份交给旧应用程序。

## 停机后创建完整 Docker 归档文件

**请勿只复制使用中的 `nexa.db`，或漏掉使用中的 WAL 文件。** 程序运行时使用便携式导出；否则先停止应用程序，再复制完整数据目录。请勿删除锁文件：停止进程会释放内核锁，而不移除 inode。

若使用 `docker run` 快速开始，请使用具名容器 `nexa-home`。若自行选择其他名称，请替换为该确切容器名称。示例需要 POSIX shell 与 `sha256sum`；若系统未提供，请安装 GNU coreutils：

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

40 秒停止等待时间让精简快速开始的容器也有时间完成请求。重启为异步操作；恢复使用前请检查是否就绪。备份会记录容器不可变的本机镜像 ID。请另行保存匹配的镜像仓库 digest 或镜像归档：仅有 ID 无法取回已遗失的镜像，而 `latest` 可能变动。若使用 Compose 管理，请改用标准项目与本机环境文件，并从源代码工作目录的根目录运行。`c` 只是便利的 shell 函数，不是应用程序命令：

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

归档串流保留数字形式的所有权与私有权限，不会将凭证数据解压缩至公开主机目录。目录维持 `0700`、文件维持 `0600`；主机外的副本应加密，并尽可能另存校验和。校验和可侦测损坏，但无法抵挡能同时替换两个文件的攻击者，因此不等于真实性保护。

任何命令失败都会中止此流程；来源服务可能刻意保持停止。请检查错误，再决定何时重启。请勿在同一数据目录初始化另一个服务，也不要使用全局 prune 排解问题。

原生运行时，请先正常停止进程，再由目录所有者归档**整个**私有数据目录，保留数字所有权与权限。若要在原生与 Docker 所有权之间迁移，优先使用便携式 JSON。完整归档文件会保留原始 UID；请勿以允许所有人写入来解决不匹配问题。

## 将归档文件恢复至独立存储空间

不要在唯一的生产环境副本上实验。保留来源数据卷与归档文件，不要更改。使用备份所记录、精确兼容的镜像／源代码版本；较旧可执行文件遇到未知的新版结构会拒绝启动，而不是降级它。

### 恢复 Docker run 安装

将 `backup_dir` 设为依照上述 Docker run 步骤创建的备份绝对路径。验证两个校验和并使用记录的本机镜像 ID，不使用可能已更新的 `latest` 标签。若该镜像已遗失，请先从另行保存的镜像仓库 digest 或镜像归档恢复，并确认 ID 匹配。创建全新且名称唯一的恢复数据卷与已停止的脱机 doctor 容器，并只恢复至该新数据卷：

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

Doctor 成功后，创建专用 bridge 网络，并在未使用的环回地址端口启动隔离的恢复实例。不要连接无关容器；Docker／主机管理员与已连接的容器可直接访问后端。恢复数据中的已启用健康检查会恢复，并可能连接至其设置目标；归档中的通知暂停可能已到期，触发提前检查和通知。启动前请审查备份并限制网络访问：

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

在同一主机打开 `http://127.0.0.1:18081`，使用**归档文件中的**管理员凭证登录。验证服务目录、设置、图片、新的导出及正常更改操作。完整归档文件会保留初始化，不应生成新初始化令牌。切换至恢复数据前，先停止恢复及生产实例，恢复生产环境的 HTTPS／Origin／Cookie 设置，并保留旧数据卷。不可让两个写入进程共享相同数据。确认独立备份与新安装前，请保留恢复数据卷与容器；清理是另一项需要明确决定的操作。

### 恢复 Compose 安装

1. 在可信任备份所在目录验证校验和：

   ```sh
   cd /absolute/private/backup-directory
   sha256sum -c data.tar.sha256
   ```

2. 回到源代码工作目录。将环境文件复制为已被 Git 忽略的 `deploy/.env.recovery`，并修改为隔离恢复设置：环回地址绑定、未使用的端口（例如 `18081`）、精确的 `http://127.0.0.1:18081` Origin、无可信任代理，以及明确的本机 HTTP Cookie 例外。不要对互联网开放。选择兼容且已在本机构建的镜像。

3. 选择从未使用过的新项目名称，并确认没有同名项目的容器或数据卷。所有恢复命令都应使用该名称：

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

4. 只恢复至这个全新、已停止的容器／数据卷。将 `backup_dir` 设为已验证的私有备份绝对路径：

   ```sh
   docker cp --archive - "${target}:/data" < "$backup_dir/data.tar"
   r run --rm --no-deps nexa-home doctor
   r up --detach --no-build --pull never --wait
   ```

5. 打开隔离的恢复 Origin，使用**归档文件中的**管理员凭证登录。完整归档文件会保留初始化与会话，不应生成新初始化令牌。请验证所有图标、服务目录／顺序／可见性／设置、新的便携式导出及正常更改操作。Doctor 会检查已知结构版本、SQLite 完整性、外键与存储图标字节；不会重置登录凭证，也不会清理孤立文件。

6. 切换为生产环境前，先停止恢复与生产实例，恢复生产环境的 HTTPS／Origin／Cookie 设置。可再次完整复制已停止的数据至新的生产数据卷，或明确将生产环境挂载切换到已验证的恢复数据卷。保留旧数据卷。请勿让暂存与生产应用程序同时使用相同数据。将选定的挂载／项目对应保存在受保护的部署设置。

切换挂载的覆写设置可将已验证的恢复数据卷标示为 **external**，使生产环境中的 Compose 不拥有或删除它：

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

本机覆写档应放在已被 Git 忽略的 `.local/`，后续 Compose 命令必须一致包含它。生产环境使用此外部数据卷期间，必须保留恢复项目与数据卷。保留期间不要对任何一个项目运行 `down --volumes`。独立备份与新生产实例验证完成后，清理也必须由运维人员针对精确已知资源另行明确决定，不可使用查找结果进行批量删除。

## 升级流程

1. 阅读版本说明及支持架构／结构更改，固定使用经审查的源代码修订或已验证镜像，不要使用未审查的浮动镜像。
2. 导出包含图标的完整便携式 JSON，创建停机后的完整归档文件，并记录精确的旧镜像／源代码与部署设置。
3. 在本机构建目标版本，或获取另行验证的发行产物。保留数据卷、项目名称、Origin、代理信任与私有所有权。
4. 使用保留的数据卷启动一个目标实例。启动时会以数据锁串行化迁移、检查已知结构，并在向前迁移前创建安全快照。此类数据卷内快照不能取代卷外备份及其匹配图标资源。
5. 检查就绪状态、版本、受限日志、登录、公开／私人行为、图标与新导出。确认正常停止／启动可保留数据与预期会话。
6. 新版本验收前保留旧备份／镜像。不要只因健康检查成功就丢弃恢复依据。

### 回滚到旧版

回滚时，先停止目标版本。较旧可执行文件只能搭配它支持的结构版本。若结构已升级，请以兼容的旧镜像，将**升级前的完整备份**恢复至独立存储空间、验证后，再于两个实例皆停止时切换挂载。请勿强制更改 `user_version`、修改初始迁移，或只覆写数据库而留下不匹配的图标资源。

### 数据库迁移与快照

既有数据库从结构版本 1–7 升至 8 时，启动进程会先创建私有快照并同步写入磁盘。文件名包含起始与目标版本，较早构建会使用各自的目标版本。

| 起始版本 | 第一个迁移步骤 | 此构建的快照 |
| --- | --- | --- |
| 1 | `002_themes.sql` 添加主题字段 | `nexa.pre-migration-v1-to-v8.db` |
| 2 | `003_service_health.sql` 添加监控 | `nexa.pre-migration-v2-to-v8.db` |
| 3 | `004_appearance.sql` 添加布局与背景 | `nexa.pre-migration-v3-to-v8.db` |
| 4 | `005_health_history.sql` 添加健康事件 | `nexa.pre-migration-v4-to-v8.db` |
| 5 | `006_service_order.sql` 添加全局服务排序索引 | `nexa.pre-migration-v5-to-v8.db` |
| 6 | `007_notification_maintenance.sql` 新增通知暂停，兼容稳定版与开发版的结构版本 6 | `nexa.pre-migration-v6-to-v8.db` |
| 7 | `008_health_metrics.sql` 添加按小时汇总的健康检查记录 | `nexa.pre-migration-v7-to-v8.db` |

- **保存与保护**。快照含有已提交的 WAL 数据及敏感的验证状态。回滚到旧版需要匹配图标，请在数据卷外保留升级前的完整归档。
- **启动受阻**。若迁移尚未完成且快照已存在，启动会中止。请停止服务、查明原因，将该快照移至私有备份空间，解决问题后再重试。请保留唯一的恢复副本。
- **其他情况**。全新安装与迁移成功后的重启会跳过快照。`doctor` 以只读方式打开支持的结构。启动进程会在更改 journal 前拒绝无效或过新的结构版本。

## 登录凭证遗失与安全事件恢复

系统没有默认密码、电子邮件重置或未经验证的重置端点。管理员密码遗失时，请保留旧安装，创建新的私有数据目录／数据卷、完成受保护设置，再导入最新的**便携式**备份。此流程刻意使用新管理员来恢复配置。停机完整归档文件则会恢复旧账户／密码摘要；复制它不会重置未知密码。没有可用的便携式备份时，不提供支持的自动登录凭证重置流程；请保留数据并寻求可信任维护者的脱机协助，不要删除数据表或数据。

若怀疑遭入侵，请隔离访问、保留停机后的鉴识副本与受保护日志，再使用干净主机／镜像及可信任备份。更改管理员密码以撤销所有会话，并在重新开放前检查服务网址、可见性、图标与代理设置。基础设施副本可能恢复旧会话摘要，因此事件恢复后更改密码很重要。若私人网址暴露了其他 NAS／服务凭证，也应在 Nexa Home 之外轮替这些凭证。

损坏或不安全的目录应拒绝通过检查。请保护归档文件与日志，只在脱机时运行 doctor，并将已知正常的副本恢复至新存储空间。不要以 `chmod 777` 掩盖损坏、禁用文件锁、修改结构版本、跳过 TLS 验证，或删除唯一备份。
