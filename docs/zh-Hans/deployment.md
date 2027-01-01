# 部署

[English](../deployment.md) | [繁體中文](../zh-Hant/deployment.md) | **简体中文** | [日本語](../ja/deployment.md)

| 需求 | 操作指南 |
| --- | --- |
| 在这台电脑试用 | [启动预构建镜像](#预构建镜像快速启动) |
| 长期运行容器 | [Docker run 设置](#docker-run-设置详解)或 [Compose 快速启动](#compose-替代方案) |
| 调整 Compose 设置 | [镜像、环境变量与存储](#docker-compose) |
| 运行 Linux 原生程序 | [验证下载文件](#发行版本下载与验证)，再[在本机运行](#在本机运行) |
| 从其他设备连接 | [HTTPS 与代理信任](#https-与代理信任) |
| 跨项目监控容器 | [Docker 服务健康检查](#docker-服务健康检查)与[故障通知](#可选的故障通知) |
| 更新既有安装 | [备份与升级流程](backup-and-recovery.md#升级流程)，再依 [Docker run 更新步骤](#更新-docker-run-安装)替换容器 |
| 排查问题 | [常见问题](#常见问题) |

## 先决条件

- **主机**可使用 Linux `amd64`（x86-64）、`arm64`（AArch64）或支持 Linux 容器的 Docker。
- **Docker** 环回地址示例需要 Engine 28.0 或更新版本。旧版可能让同一网段访问发布至 localhost 的端口，请升级或另行保证网络隔离。
- **Compose** 示例与测试需要 v2.24.4 或更新版本。使用预构建镜像时，只需 Docker 即可启动。
- **存储空间**请使用私有、可写入且持久保存的本机磁盘。请勿将使用中的 SQLite 放在 NFS、SMB、同步文件夹或多写入进程共享的数据卷。
- **远程访问**需要 HTTPS 反向代理与可信证书，并以防火墙防止直接连接至后端。

可使用已发布的镜像或[从源代码构建](development.md#从源代码构建)。以 Docker 构建时，BuildKit 会自动获取固定版本的 Node 与 Go 构建器镜像。构建结果只会留在本机。

## 预构建镜像快速启动

以下适用于浏览器与服务位于同一主机的**全新安装**。请使用支持 `serve-local` 的已发布 Linux amd64／arm64 镜像；较旧镜像不支持此模式。镜像会自动选择主机架构：

```sh
docker run -d --pull always \
  --name nexa-home \
  -p 127.0.0.1:8080:8080 \
  -v nexa-home-data:/data \
  ghcr.io/ame1973/nexa-home:latest \
  serve-local
```

`--pull always` 会在创建容器前获取目前镜像。`serve-local` 默认将 Origin 固定为 `http://127.0.0.1:8080`，并明确启用 HTTP Cookie，不影响一般 `serve` 的默认值。若较旧镜像显示未知命令，请使用包含此模式的发行版本，或使用下方的加固替代方案。快速开始使用 Docker 默认 bridge：即使主机发布的端口仅绑定环回地址，同一网络的其他容器及 Docker／主机管理员仍可连到后端。

容器启动后，可用下列命令检查是否就绪。若仍在启动中，请稍候再试：

```sh
docker exec nexa-home /nexa-home healthcheck
```

在**同一主机**打开 `http://127.0.0.1:8080/setup`，并仅在自己的本机终端读取一次性初始化令牌：

```sh
docker logs nexa-home
```

请勿公开启动日志或令牌。系统没有默认管理员／密码。令牌 30 分钟后到期；重启尚未初始化的服务会生成新令牌。

此示例仅为**隔离的环回地址访问**明确启用 HTTP Cookie。其他设备的浏览器无法连到服务器的 `127.0.0.1`。远程访问必须使用一般 `serve`，依下方说明设置 HTTPS 代理、精确的 HTTPS `NEXA_PUBLIC_ORIGIN` 及 `NEXA_ALLOW_HTTP_COOKIE=false`，并维持后端私有。不可将 HTTP 默认设置暴露至互联网。

若使用其他本机主机端口，请修改发布端口，并将 `NEXA_PUBLIC_ORIGIN` 设为匹配的环回 HTTP Origin。`serve-local` 拒绝非环回 Origin 与可信任代理；原生可执行文件默认只在环回地址监听。镜像会在容器网络接口监听，因此主机发布端口仍须绑定环回地址。

`nexa-home-data` 是具名数据卷，替换容器后仍会保留 `/data`。此精简示例未设置自动重启或延长停止等待时间；请参考下方加固替代方案。`latest` 标签可能随稳定版本更新；拉取新镜像不会自动更新既有容器。更改版本或部署方式前，请保留数据卷并创建[完整备份](backup-and-recovery.md)。若要控制升级，请选择经审查的发行版本，或使用该版本已验证 `image-digest.txt` 中的不可变引用。

**既有安装：** 此全新安装的数据卷与提供的 Compose 数据卷 `nexa-home_nexa_data` 不同。切换前请创建便携式及完整停机备份、停止既有服务，并确认其确切数据卷。若要沿用它，只需将示例的数据卷名称换成已确认的名称。不可让两个写入进程共享同一数据卷。若意外看到首次设置界面，应停止并检查挂载，而不是初始化空的安装。

## Docker run 设置详解

若要长期在本机运行，可使用这个加固的快速开始**替代方案**。此示例使用镜像默认的 `serve` 命令及明确的 HTTP 设置，也适用于较旧镜像。不可让两个示例同时使用同一份数据；替换既有容器前请依照下方更新与备份说明操作。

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

拉取镜像与创建网络都成功后才会启动容器。`nexa-home-net` 是专用 bridge，只应连接 Nexa Home 与可信任代理，因为已连接的容器及 Docker／主机管理员可连到后端；此网络不限制向外发送的健康检查。若网络已存在，请先检查成员，明确沿用可信任的专用网络，不要加入无关网络。

下列选项可依主机调整，但更改指令不会修改既有容器；请先备份数据，再依[更新流程](#更新-docker-run-安装)重新创建容器。

| 选项 | 用途 |
| --- | --- |
| `--pull never` | 明确拉取成功后，使用本机刚获取的镜像，而非隐式拉取另一个镜像。 |
| `--network nexa-home-net` | 连接专用 bridge；只应让可信任容器加入。Docker／主机管理员及已连接的容器可连到后端，此网络不限制向外发送的健康检查。 |
| `--publish 127.0.0.1:8080:8080` | 只在 Docker 主机的环回地址发布端口；请依上方先决条件使用 Docker Engine 28.0 或更新版本。 |
| `NEXA_PUBLIC_ORIGIN` 与 `NEXA_ALLOW_HTTP_COOKIE` | 设置浏览器实际使用的本机 Origin，并明确允许此隔离示例的 HTTP 会话 Cookie。远程安装需要 HTTPS 与安全 Cookie。 |
| `--volume nexa-home-data:/data` | 在容器之外持久保存应用程序数据。切换安装前请备份数据卷，不可让两个写入进程共享。 |
| `--read-only` 与 `--tmpfs /tmp:...` | 将容器根文件系统设为只读，并提供 16 MiB 的暂存 `/tmp`；独立的数据卷仍可写入。 |
| `--cap-drop ALL` 与 `--security-opt no-new-privileges` | 移除 Linux capabilities，并防止容器进程获取额外权限。 |
| `--pids-limit 128` 与 `--memory 512m` | 限制容器进程数与内存；可依主机调整，更改后请测试导入等操作。 |
| `--restart unless-stopped` | 设置 Docker 自动重启容器，除非容器已被明确停止。 |
| `--stop-timeout 40` | 在 Docker 强制停止容器前，为程序最多 30 秒的 HTTP 关机收尾保留时间。 |
| `--log-driver json-file` 与 `--log-opt` | 设置 JSON 日志驱动程序，并依示例的大小与数量限制轮替。日志可能含初始化令牌，请妥善保护。 |

远程访问请见 [HTTPS 与代理信任](#https-与代理信任)，持久保存选项请见[存储与绑定挂载](#存储与绑定挂载)。

## 更新 Docker run 安装

更新前请导出含图片的便携式备份、创建完整停机备份，并记录既有镜像与容器设置。请先阅读[升级流程](backup-and-recovery.md#升级流程)。若容器名称为 `nexa-home`，先拉取新镜像、停止旧容器，并将它改为不同名称，而非删除：

```sh
docker pull ghcr.io/ame1973/nexa-home:latest &&
docker stop --time 40 nexa-home &&
docker rename nexa-home nexa-home-previous
```

若 `nexa-home-previous` 已存在，请选择其他未使用的名称，不可覆写。拉取失败时旧服务会继续运行；停止后发生的失败则会使它保持停止。明确指定 40 秒停止等待时间，让使用精简示例的旧容器也能等待请求完成。依照原有设置重新创建容器：基本本机安装使用快速开始指令，将 `--pull always` 改为 `--pull never` 以沿用刚拉取的镜像；加固安装使用其 `docker run` 指令并沿用既有专用网络。保留**相同且已确认的数据卷**，以及任何自定义 HTTPS、Origin、代理与资源设置。既有远程部署不可使用环回 HTTP 默认设置。

接受更新前，请检查健康状态、登录、设置、图片与新的导出。确认可恢复之前，请保留旧容器、镜像及数据卷外备份。若数据库结构已升级，回滚时必须将兼容的升级前归档恢复到独立存储空间；直接让旧容器使用已迁移的数据卷无法完成回滚。

## Compose 替代方案

若要使用 Compose 管理，请从同一个经审查的仓库 revision，将根目录的 [compose.yaml](../../compose.yaml) 与 [.env.example](../../.env.example) 下载到空目录。两份文件都不引用 Dockerfile、源代码目录或其他 Compose 文件。

```sh
cp .env.example .env
docker compose up --detach --wait
docker compose exec -T nexa-home /nexa-home healthcheck
```

复制后的默认设置明确启用**隔离环回地址的 HTTP 例外**。在同一主机打开 `http://127.0.0.1:8080/setup`，并仅在自己的本机终端读取一次性初始化令牌：

```sh
docker compose logs nexa-home
```

请勿公开启动日志。系统没有默认管理员／密码，远程浏览器也无法使用主机的环回地址。远程访问必须依下方说明设置 HTTPS 代理、精确的 HTTPS `NEXA_PUBLIC_ORIGIN` 及 `NEXA_ALLOW_HTTP_COOKIE=false`，并维持后端私有。不可将 HTTP 默认设置暴露至互联网。

镜像默认为 `ghcr.io/ame1973/nexa-home:latest`，会选取主机的 Linux 架构。`pull_policy: always` 会在 `up` 时拉取所选引用，不是后台自动更新程序。若要控制升级，可在 `.env` 将 `NEXA_IMAGE` 设为经审查的发行版本引用，或 `image-digest.txt` 中完整且不可变的索引引用。Fork 可设置自己的 GHCR namespace；shell 环境变量会优先于 `.env`。

两份 Compose 刻意使用相同的 `nexa-home` 项目名称与 `nexa-home_nexa_data` 数据卷。切换既有安装方式前，先备份并停止旧服务，再保留相同的项目／数据卷；不可让两个写入进程共享同一份数据。两份文件应用相同的非 root 用户、健康检查、资源上限与运行时保护。一般更新不可使用 `docker compose down --volumes`，本机 `.env` 设置也不可提交至 Git。

## 发行版本下载与验证

[GitHub Releases](https://github.com/ame1973/nexa-home/releases) 提供 Linux amd64／arm64 可执行文件归档、`SHA256SUMS` 与 `image-digest.txt`。各归档文件包含可执行文件与许可原文。请从预定版本将四个资产下载到空目录，将 `VERSION` 设为下载的发行版本并选择架构，再验证并解开：

```sh
VERSION=REPLACE_WITH_RELEASE_VERSION
ARCH=amd64
sha256sum --check SHA256SUMS
mkdir "nexa-home_${VERSION}_${ARCH}"
tar -xzf "nexa-home_${VERSION}_linux_${ARCH}.tar.gz" \
  -C "nexa-home_${VERSION}_${ARCH}"
"./nexa-home_${VERSION}_${ARCH}/nexa-home" version
```

AArch64 请使用 `ARCH=arm64`。校验和用来侦测损毁，并非独立验证发布者身份的签章；请确认仓库与 HTTPS Origin。启动可执行文件前，请依[原生可执行文件](#原生可执行文件)设置私有数据目录与传输选项。

若要搭配源代码构建用的 Compose 使用已发布镜像，请在已被 Git 忽略的 `deploy/.env` 将 `NEXA_IMAGE` 设为预定版本或 `image-digest.txt` 中的确切引用，再拉取并启动，不要重新构建：

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml pull
docker compose --env-file deploy/.env -f deploy/compose.yaml \
  up --detach --no-build --pull always --wait
```

镜像索引会选取主机的 Linux 架构。私有包需要适当的镜像仓库访问权；不可把凭证写入 Compose、镜像网址或公开日志。

## Docker Compose

在仓库根目录运行：

```sh
cp deploy/.env.example deploy/.env
```

编辑 `deploy/.env`。生产环境的 HTTPS 部署应设置浏览器实际使用的 Origin，并保持禁用不安全的 Cookie：

```dotenv
NEXA_IMAGE=nexa-home:local
NEXA_HOST_BIND=127.0.0.1
NEXA_HOST_PORT=8080
NEXA_PUBLIC_ORIGIN=https://home.example.com
NEXA_TRUSTED_PROXY_CIDRS=
NEXA_ALLOW_HTTP_COOKIE=false
NEXA_LOG_LEVEL=info
```

将 `home.example.com` 换成自己的网域。代理信任清单留白是安全的：程序会使用直接连接端的地址，而非不可信的转发客户端地址。只有确定代理拓朴时，才设置范围狭窄且正确的代理端 CIDR。

构建并启动：

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml up --detach --build --wait
docker compose --env-file deploy/.env -f deploy/compose.yaml ps
docker compose --env-file deploy/.env -f deploy/compose.yaml exec -T nexa-home /nexa-home healthcheck
```

默认具名数据卷为 `nexa-home_nexa_data`。一般升级请维持相同的 Compose 项目名称。不同的 `--project-name` 会刻意创建不同存储空间；若意外看到首次设置界面，应停止并检查挂载，而不是覆写或初始化旧安装。

请在**本机**读取一次性初始化令牌：

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml logs nexa-home
```

初始化前的启动日志包含有效凭证。请勿粘贴到 issue 或公开终端录像。于已设置的 HTTPS Origin 打开 `/setup`，创建管理员后登录。系统没有默认账户／密码。令牌 30 分钟后到期；重启尚未初始化的服务会生成新令牌。

运行时采用 scratch 镜像：UID／GID `10001:10001`、私有 `/data`、不含 shell／Node／编译器／包管理器、移除 capabilities、启用 no-new-privileges，并使用只读根文件系统。镜像包含固定版本 Go 构建器的系统 CA 证书集，让可选的 HTTPS 服务检查能验证公共证书；私有 CA 则须明确加入容器的信任设置。绝不可禁用 TLS 验证。`/tmp` 是 16 MiB 的 noexec／nosuid／nodev tmpfs。Compose 提供 512 MiB 内存上限、128 个 PID 上限、有大小限制的 JSON 日志，以及 40 秒停止宽限，让应用程序完成 30 秒的关机收尾。若修改部署资源，请在新限制下测试导入与正常关机。

若 HTTPS 健康检查端点由私有 CA 签署，可使用经审查的本机 Compose 覆写设置，将其**公开 CA 证书**挂载在内置证书旁；文件必须存在，且可由容器用户读取。绝不可挂载 CA 私钥，只信任预期的 CA：

```yaml
services:
  nexa-home:
    volumes:
      - type: bind
        source: ./my-service-ca.crt
        target: /etc/ssl/certs/private-service-ca.crt
        read_only: true
```

请勿加入 Docker socket、特权模式、主机网络或无关主机挂载。`docker compose exec ... sh` 不是维护界面；请改用 `healthcheck`、`doctor` 与备份界面。

## Docker 服务健康检查

容器的 `/nexa-home healthcheck` 会检查 Nexa Home 自己的 `/readyz`。服务健康检查也从 Nexa Home 容器发出，因此 `localhost` 和 `127.0.0.1` 都指向该容器。如果浏览器能打开局域网链接，但「**管理 → 健康总览**」显示超时，请检查 Nexa Home 到目标服务的网络路径。

同一台 Docker 主机上的不同 Compose 项目或 Portainer Stack 可以通过共享桥接网络连接。网络成员能互相访问对方的监听端口，包括 Nexa 后端。请按信任范围分开创建网络，并保留反向代理的专用网络。若 Nexa 已能连到目标，可跳过此设置。

在 Docker 主机上创建一次内部桥接网络。使用 Portainer 时，可在「**Networks → Add network**」选择 bridge 驱动程序并启用内部网络模式。

```sh
docker network create --driver bridge --internal nexa-monitor
```

将下列设置合并至 Nexa Home 的 Stack，并保留各服务原有的网络。明确列出网络会取代默认的隐含连接，因此示例保留了 `default`。内部桥接网络本身没有对外连接的默认路由。

```yaml
services:
  nexa-home:
    networks: [default, nexa-monitor]

networks:
  nexa-monitor:
    external: true
```

在目标 Stack 中，将 `app` 换成实际的服务名称，并在共享网络上指定唯一的别名。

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

应用两个 Stack 后，运行 `docker network inspect nexa-monitor` 确认网络成员。若要先用运行中的容器测试，可将下列指令中的容器名称换成实际名称。手动连接只属于当前容器，请将网络设置写入双方的 Stack 文件，让重建后的容器也能加入。

```sh
docker network connect nexa-monitor nexa-home
docker network connect --alias photos-health nexa-monitor photos-app
```

以 `19000:9000` 的端口映射为例，浏览器链接可保留 `http://nas.example:19000/`。若应用程序在容器网络接口提供 `/health`，请将检查网址设为 `http://photos-health:9000/health`。保存后，在「**健康总览**」确认最新检查时间与 HTTP 状态码。DNS 查找失败时请检查网络成员与别名，超时则检查监听地址、容器内部端口和防火墙。请选择能在五秒内对未登录的 GET 请求直接返回 2xx 的路径。若收到导向登录页的 302 响应，该服务会显示为无法使用。

## 可选的故障通知

使用包含此功能的构建时，在本机环境文件将 `NEXA_NOTIFICATION_WEBHOOK` 设为可信任接收端的完整 HTTPS 网址，再重新创建服务。根目录与源代码构建用的 Compose 都会传入此变量；留白即禁用通知。使用纯 HTTP 必须设为 `NEXA_NOTIFICATION_ALLOW_HTTP=true`，且仅适用于隔离的可信网络；这与 HTTP Cookie 例外无关。独立可执行文件更改环境后须重启。单靠设置无法替旧发行版本加入此功能。

若网址路径或查询字符串含有令牌，请将整个网址视为凭证。`.env` 应保持私有且不可提交至 Git；Docker 管理员可查看容器环境，展开后的 Compose 设置也可能泄露其值。Compose 环境文件中含有 `$` 的值应使用单引号。Webhook 不会写入数据库、公开 API 或便携式备份。完整网址（包含路径及查询字符串中的令牌）会发送给指定接收端，也可能由接收端访问日志或其反向代理记录；请限制这些日志的访问，并在诊断数据中屏蔽网址。若必须使用仅限请求头的验证，请另用可信任转接程序保存凭证：Nexa Home 不会加入验证请求头。不可将网址放进日志或截图。

先为要监控的服务启用健康检查，再打开「**管理 → 通知**」查看发送状态及经确认后发送测试。接收端会获取受监控服务的名称与 ID，包括隐藏服务。请使用可信任接收端并管制网络输出；一般服务链接绝不会成为通知目的地。

使用包含通知防抖的构建时，可在环境中将 `NEXA_NOTIFICATION_FAILURE_THRESHOLD` 与 `NEXA_NOTIFICATION_RECOVERY_THRESHOLD` 设为 1 至 10 的整数，再重建容器或重启可执行文件。两者默认均为 1，适用于所有受监控服务。连续失败达到设置次数才确认故障；只有先确认故障，且连续成功达到设置次数后才确认恢复。例如门槛为 2 时，首次观察后至少还需一个检查间隔；更大的门槛会增加间隔，也可能受排队延迟。成功检查会重置待确认的失败次数，失败检查会重置待确认的恢复次数。监控重启、配置取代或状态过期的间隔会重置待确认次数。确认状态只保存在内存中；重启后，持续故障在再次确认时可能再发出通知。首页与健康检查历史仍显示个别检查。管理员看到的通知确认状态不代表通知已送达。门槛属于环境设置，不包含在便携式备份中。

Webhook 以 POST 接收 JSON，例如：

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

事件为 `down`、`recovered` 或 `test`；测试事件的服务、原因与 HTTP 状态字段均为 null。原因限定为 `http`、`timeout`、`dns`、`tls` 或 `network`；HTTP 状态可以是 null，恢复事件没有原因。不会发送健康检查网址、响应内容、浏览器 Cookie、Authorization 或 Referer。接收端必须接受此 JSON 格式；若服务需要其他格式，须另行使用可信任的转接程序。

通知仅尽力发送，不是保证送达的警报系统：单一工作进程每秒最多发送一条，五秒超时，不跟随重定向、不使用代理、不重试，并验证 TLS 证书。内存队列最多容纳 128 条等待事件，另有一条可发送中；满载时会舍弃并计数。重启会失去队列事件及发送状态；配置更改后，已排入的事件仍可能送出。最新结果可能来自任何事件，不一定是测试；2xx 只表示接收端成功响应，不保证后续通知送达。测试请求每 30 秒最多一次。重要警报应另行监控接收端。

## 隔离 HTTP 例外

环回地址测试可将本机环境文件改为：

```dotenv
NEXA_HOST_BIND=127.0.0.1
NEXA_HOST_PORT=8080
NEXA_PUBLIC_ORIGIN=http://127.0.0.1:8080
NEXA_TRUSTED_PROXY_CIDRS=
NEXA_ALLOW_HTTP_COOKIE=true
```

使用相同的 `up` 命令重建服务，并打开 `http://127.0.0.1:8080`。其他机器上的浏览器无法连到 NAS 的环回地址。若刻意部署在隔离 LAN，请绑定 NAS 实际的 LAN 地址，并设置匹配的 `http://NAS-LAN-IP:port` Origin，同时将端口限制于该可信任 LAN。**请勿将此 HTTP 例外暴露至互联网。** 遇到证书错误时，应修复证书或可信任 CA，而非降低 TLS 检查。

## HTTPS 与代理信任

[NGINX 站点示例](../../deploy/nginx.conf.example) 应放在既有的 `http {}` 区块中。请提供自己的证书和私钥、替换主机名称，并视需要调整环回后端端口。TLS 在代理端终止；Nexa Home 本身在后方提供 HTTP。

示例会：

- 保留所有路径与原始主机，包括非默认端口。
- 在单一边界代理处取代传入的转发客户端历程。
- 允许 16 MiB 备份主体、禁用共享缓存，并避免代理将请求主体／响应暂存至磁盘。
- 允许五分钟的导入响应时间，但不取代应用程序本身的限制。
- 保留应用程序 CSP 与其他安全响应头，并加入只作用于该主机的 HSTS。只有确定会持续使用 HTTPS 的主机名称才应启用 HSTS；示例不使用 preload，也不涵盖无关子网域。

请在既有代理／NAS 服务设置 HTTP 至 HTTPS 重定向及证书更新。应发布在 `/`，而非 `/nexa/`。请勿在代理加入独立 SPA fallback、静态 `/assets/` 别名、共享 API 缓存、宽松 CORS 请求头，或允许 `unsafe-inline` 脚本的 CSP。

`NEXA_PUBLIC_ORIGIN` 必须是精确的浏览器 Origin。转发的主机／协议请求头不会重新定义它。主机反向代理经 Docker 发布的端口连接时，应用程序可能看到 Docker bridge gateway，而非 `127.0.0.1`。若需要准确转发客户端地址，请先确认实际代理端，再信任该精确地址或专用网段。请勿信任所有地址或无关容器。信任清单留白比猜测安全。

## 安装至设备

使用包含安装功能的构建时，请打开已设置的 HTTPS Origin，并选择页面底部的「**安装应用程序**」。若浏览器未提供安装提示，请使用其安装或加入主界面的菜单。iPhone／iPad 可在 Safari 打开页面，选择分享 → 加入主界面。浏览器支持与菜单名称可能不同；环回地址的开发环境也可能支持安装。安装快捷方式不包含 service worker 或脱机缓存，也不会绕过登录。较旧的发行版本可能不包含此功能。

## 存储与绑定挂载

具名数据卷会继承镜像的 `10001:10001` 所有权与 `0700` 目录权限。应用程序以 `0600` 创建数据库／锁文件，并拒绝不安全的既有路径，不会默默运行 chmod／chown。

若 NAS 工具要求绑定挂载，请先创建新的专用目录，由 UID／GID `10001:10001` 拥有，权限为 `0700`。请勿递归更改既有共享 NAS 目录的所有权。可使用以下覆写设置：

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

目录不存在时应失败，而不是自动创建由 root 拥有、权限为 `0755` 的路径。先备份并停止服务，再保护既有数据库／图标文件。不要用符号链接作为数据目录快捷方式。同一 `/data` 不可同时由两个应用程序，或运行中的应用程序与脱机 doctor 打开。

## 原生可执行文件

使用专用的非 root 用户运行，并由该用户拥有私有的绝对数据路径。可执行文件内嵌 SPA，只使用一条 SQLite 连接，不需要 Node 服务或独立静态网页服务器。从源代码构建请见[开发指南](development.md#从源代码构建)。

### 在本机运行

以下为隔离的环回地址安装方式，示例使用从源代码构建、位于仓库根目录的可执行文件。若使用发行版归档文件，请将 `./bin/nexa-home` 换成解压后的可执行文件路径：

```sh
NEXA_LISTEN=127.0.0.1:8080 \
NEXA_DATA_DIR="$PWD/data" \
NEXA_PUBLIC_ORIGIN=http://127.0.0.1:8080 \
NEXA_ALLOW_HTTP_COOKIE=true \
./bin/nexa-home
```

打开 `http://127.0.0.1:8080/setup`。启动日志包含有效期为 30 分钟的一次性初始化令牌。将它贴入屏蔽显示的设置字段，选择用户名，并创建 12–128 个字符的专用密码。设置流程不会创建默认账户或密码。初始化后即可登录管理服务。

HTTP 会话 Cookie 仅是隔离可信任 LAN 或环回测试的明确例外。请勿将此设置暴露至互联网。远程访问应在反向代理使用 HTTPS，设置精确的公开 Origin，并维持 `NEXA_ALLOW_HTTP_COOKIE=false`。Nexa Home 本身在代理后方以 HTTP 监听。

初始化令牌只会输出至本机启动日志，即使日志层级设为 `error` 亦然。请将启动日志视为敏感数据。任何 HTTP 端点都不会返回此令牌。重启尚未初始化的实例会生成新令牌；已初始化的实例不会生成初始化令牌。以 SIGTERM 或 Ctrl+C 停止进程。程序会先完成进行中的 HTTP 工作、关闭待处理的导入与存储资源，再释放数据目录的独占权。

### 设置

| 变量                                   | 默认值         | 说明                                                                         |
| -------------------------------------- | -------------- | ---------------------------------------------------------------------------- |
| `NEXA_LISTEN`                          | `0.0.0.0:8080` | HTTP 监听地址，必须包含 1 至 65535 的端口                                  |
| `NEXA_DATA_DIR`                        | `/data`        | 私有、持久性本机存储空间的绝对路径                                           |
| `NEXA_PUBLIC_ORIGIN`                   | 未设置         | 精确的浏览器 Origin，例如 `https://home.example.com`；设置可信任代理时为必填 |
| `NEXA_TRUSTED_PROXY_CIDRS`             | 空白           | 以逗号分隔的代理端网段；仅信任实际的反向代理                                 |
| `NEXA_ALLOW_HTTP_COOKIE`               | `false`        | 仅在隔离的 HTTP 环境下允许非安全 Cookie                                |
| `NEXA_NOTIFICATION_WEBHOOK`            | 空白           | 可选的可信任 HTTPS Webhook；网址可能包含敏感信息                                 |
| `NEXA_NOTIFICATION_ALLOW_HTTP`         | `false`        | 仅在隔离的可信任网络允许 HTTP Webhook                                        |
| `NEXA_HEALTH_CONCURRENCY`              | `16`           | 并发的定时健康检查数（1–64）。手动测试独立运行，最多并发 4 个请求。调试日志会记录排队与检查耗时。 |
| `NEXA_LAN_CIDRS` | — | 已登录用户自动选择 LAN 的网段，用逗号分隔 |
| `NEXA_NOTIFICATION_NTFY` | — | 可信的 ntfy 主题网址 |
| `NEXA_NOTIFICATION_DISCORD` | — | Discord Webhook 网址 |
| `NEXA_BACKUP_SCHEDULE` | — | 便携式备份周期 |
| `NEXA_BACKUP_KEEP` | `7` | 每种周期保留的份数（1–100） |
| `NEXA_BACKUP_DIR` | `/data/backups` | 容器内的绝对路径 |
| `NEXA_NOTIFICATION_FAILURE_THRESHOLD`  | `1`            | 确认故障所需的连续失败次数，范围为 1 至 10                                   |
| `NEXA_NOTIFICATION_RECOVERY_THRESHOLD` | `1`            | 确认恢复所需的连续成功次数，范围为 1 至 10                                   |
| `NEXA_LOG_LEVEL`                       | `info`         | `debug`、`info`、`warn` 或 `error`                                           |
| `TZ`                                   | 主机设置       | 不影响日志时间戳；日志一律使用 UTC                                         |

定时备份默认关闭。将 `NEXA_BACKUP_SCHEDULE` 设为 `daily`（每天）、`weekly`（周一）或 `monthly`（每月首日）。服务在启动时及每十分钟检查一次，初始化后每个 UTC 周期只生成一份当前快照。发布前会按导入规则校验包含图片的导出，并回读核对文件内容。请使用支持硬链接的可写卷和独立的私有目录（0700）。文件未加密，`nexa-auto-<period>-YYYYMMDD.json` 命名仅供本实例使用。请另存异机副本和停机归档以便完整恢复。管理端备份页显示计划和状态。连续失败仅首次触发 `backup_failed`。

所有已配置的接收端都会收到事件，包括测试和隐藏服务。请使用私有 ntfy 主题并保护 Webhook 网址。任一通道失败时整体状态显示失败。自动选链使用可信代理处理后的客户端 IP，未命中网段时选 WAN，缺少备用网址时回退到主要网址。

公开 Origin 不可包含应用程序路径或查询字符串。代理部署必须将应用程序发布在 Origin 根路径。转发的主机／协议请求头不会改变应用程序信任的 Origin。只有经设置的可信任代理链尾段，才可提供转发的客户端 IP；信任所有地址的设置会被拒绝。程序不提供宽松的 CORS 设置。

### 数据所有权

运行进程的用户必须拥有数据目录。请采用私有权限：目录为 `0700`，数据库与锁文件为 `0600`。既有路径若允许群组／其他用户访问、数据路径是符号链接，或锁文件具有多重硬链接，程序会拒绝使用，而不是默默更改权限。

目录包含 `nexa.db` 与使用期间的 SQLite WAL／共享内存文件、保存经验证且以内容寻址图片的 `assets/`，以及用于独占进程所有权的 `.nexa.lock`。同一数据目录只允许一个应用程序或脱机维护命令拥有。请勿删除锁文件来绕过所有权错误；进程离开时会自动释放锁定。请使用本机文件系统，不要使用实时同步的 SQLite 文件，或多写入进程共享的 NAS 挂载。

### 健康检查与维护

```sh
NEXA_LISTEN=127.0.0.1:8080 ./bin/nexa-home healthcheck
```

`/healthz` 报告进程是否存活；`/readyz` 检查数据库是否就绪。两者都不会泄露配置或设置凭证。`healthcheck` 使用已设置的本机监听地址、三秒超时，不使用环境代理，也不跟随重定向；它不会探测已保存的服务网址。

检查数据目录前，请先停止服务器：

```sh
NEXA_DATA_DIR="$PWD/data" ./bin/nexa-home doctor
```

`doctor` 会检查已知结构版本、SQLite 完整性、外键、保存图标及背景的哈希／元数据与图像有效性。它不会创建管理员、初始化不存在的数据库，或清理孤立文件。

## 验证与故障排查

### 常见问题

- **重启后出现首次设置：** 检查精确的项目／数据卷／数据路径。保留旧数据卷，并在误初始化新实例前先停止。
- **所有权错误：** 对已停止、专用的数据目录使用预期 UID 与私有权限。请勿以 `chmod 777` 或删除 `.nexa.lock` 作为替代方案。
- **登录无法维持：** 检查 HTTPS、Origin 与 Cookie 政策。不要在公开端点打开不安全的 Cookie。
- **更改操作返回 403：** 检查精确外部 Origin、根路径代理、有效会话／CSRF 与客户端时钟。请勿禁用 Origin 检查。
- **不健康／未知结构版本：** 在本机检查受限日志、停止服务，再运行脱机 doctor。请勿重置或覆写数据库。
- **Trivy 以非零状态结束：** 保留本次 JSON 报告并评估实际发现；若已生成报告，扫描失败时也会输出其内容。旧版特定版本的 OpenPGP 例外已移除，目前政策不含漏洞例外。详见[安全说明](../../SECURITY.zh-Hans.md)；请勿仅为通过闸门而抑制发现。

### 验证容器

```sh
# Build only the host's native architecture for the publication-format tests.
docker buildx build --load --output type=docker,oci-mediatypes=true \
  --provenance=false --file deploy/Dockerfile --tag nexa-home:local .
NEXA_TEST_IMAGE=nexa-home:local npm run test:container
NEXA_TEST_IMAGE=nexa-home:local npm run scan:image
```

容器测试需要 [package.json](../../package.json) 指定的 Node.js 版本、锁定的 npm 依赖包、Docker／Compose、tar 与 OpenSSL。测试只创建隔离且名称唯一的本机项目，在内存内使用启动凭证，并移除自己的资源；涵盖真实设置／登录、图标／目录、便携式恢复、替换容器、停机归档后恢复至全新存储空间、权限、健康检查、会话与脱机 doctor。HTTPS 验证使用私人测试 CA，不会禁用 TLS 验证。第二个测试使用固定版本的官方 registry／Buildx 镜像，在 daemon 的环回网络中，验证实际镜像保存／加载／推送、OCI 发行注记及 `latest` 精确更新。它只会写入暂存的本机镜像仓库，不需要镜像仓库凭证，也不会将 daemon socket 挂载给辅助容器。

若要创建本机双架构索引，但不发布镜像：

```sh
docker buildx build --platform linux/amd64,linux/arm64 --load \
  --output type=docker,oci-mediatypes=true --provenance=false \
  --file deploy/Dockerfile --tag nexa-home:local .
```

发布格式的往返验证，需要 Docker 的 containerd 镜像存储来保留 OCI media type；CI 会自动启用。传统保存方式仍可用于一般的单平台运行时构建，但不适用于此 OCI 发布格式闸门。多平台 `--load` 同样需要 containerd 保存。只有交叉编译不等于运行时验收：请在支持 ARM64 的引擎运行 `NEXA_TEST_IMAGE=nexa-home:local NEXA_TEST_PLATFORM=linux/arm64 npm run test:container`。可选的 `NEXA_TEST_QEMU=/absolute/path/to/qemu-aarch64` 测试设置，会以只读方式挂载用户模式解释器，并将它加到测试进入点／健康检查之前；不会启用特权模式或注册主机 binfmt。解释器不会随镜像提供。CI 定义原生 amd64 与 arm64 工作，但存在工作流程文件不代表已在托管环境实际运行。

更改数据路径、镜像或结构版本前，请先阅读[备份、升级与恢复](backup-and-recovery.md)。不要将全局 Docker prune 当成应用程序维护步骤。
