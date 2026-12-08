<div align="center">

<img src="site/images/nexa-home-logo.svg" alt="" width="180" height="180">

# Nexa Home

**让自托管服务，有一个共同的家。**

为 NAS、Homelab 与日常链接打造的简洁个人启动器。<br>
单一 Go 进程、本地 SQLite，无需额外部署数据库服务。

**[v1.5.0 已发布](https://github.com/ame1973/nexa-home/releases/tag/v1.5.0)**，提供批量管理、近期健康事件、可选通知和可安装快捷方式。

[English](readme.md) | [繁體中文](readme.zh-Hant.md) | **简体中文** | [日本語](readme.ja.md)

[介绍网站](https://nexa.huanxiang.io/zh-Hans.html) · [核心功能](#核心功能) · [快速开始](#快速开始) · [文档导航](#文档导航) · [发行版本](https://github.com/ame1973/nexa-home/releases)

</div>

![Nexa Home 桌面启动器，显示示例服务](site/images/home-zh-Hans.png)

_截图来自实际应用程序，服务数据均为示例。_

## 核心功能

| 按照你的习惯使用   | Nexa Home 提供的功能                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| **整理日常服务**   | 收藏、分类、标签、折叠分组、原子性批量更改和手动排序。                                                           |
| **快速找到链接**   | 在浏览器内搜索并使用键盘打开结果，不会抓取已保存的服务链接。                                                     |
| **监控服务状态**   | 可选的 HTTP(S) 健康检查、仅供管理员查看的近期事件，以及可选的 Webhook 通知。                                     |
| **选择喜欢的外观** | 自由搭配五种布局与配色、选择背景图片、启用玻璃效果，以及使用可安全恢复的高级 CSS。                               |
| **使用熟悉的语言** | 十二种界面语言，包括简体／繁体中文和阿拉伯语从右至左布局。                                                       |
| **决定谁能访问**   | 单一管理员、受保护的首次设置，以及公开或私有首页。                                                               |
| **自由选择图标**   | 内置 Lucide 图标，支持经过验证的 PNG、JPG/JPEG、WebP 或无活动内容的 SVG 上传；网站图标只接受上传，不会远程抓取。 |
| **保留可移植副本** | 可含本地图片的 JSON 导出、经过验证的恢复预览，以及浏览器本地备份提醒。                                           |
| **添加到主屏幕**   | 安装启动器快捷方式；不提供离线访问，也不会绕过登录。                                                             |

<details>
<summary>适用范围与限制</summary>

除必填的主要网址外，也可保存 LAN 与 WAN 链接。使用包含备用链接保护功能的构建版本时，卡片会打开主要网址，已登录的管理员可明确选择 LAN／WAN 链接；匿名访客只会收到主要链接。近期健康事件不等于正常运行时间计算；不包含自动网络切换、离线模式、多用户或 NAS／Docker 控制功能。

</details>

## 快速开始

只需要 **Docker 与 Compose**。已发布镜像支持 **Linux amd64 与 arm64**；无需 Git 工作目录、Node、Go，也不必在本地构建。

### 1. 获取部署文件

从同一个经过审查的仓库 revision，将 [compose.yaml](compose.yaml) 与 [.env.example](.env.example) 下载到空目录。这份独立 Compose 会拉取 `ghcr.io/ame1973/nexa-home:latest`。

### 2. 启动 Nexa Home

```sh
cp .env.example .env
docker compose up --detach --wait
docker compose exec -T nexa-home /nexa-home healthcheck
```

### 3. 创建管理员

在同一主机打开 **http://127.0.0.1:8080/setup**。通过 `docker compose logs nexa-home` 在**本地**读取一次性令牌，将它粘贴到遮蔽显示的设置字段，再创建账户。系统没有默认用户名或密码。令牌有效期为 30 分钟；请勿分享启动日志或令牌。

> [!WARNING]
> 提供的 `.env.example` 仅针对**隔离的回环地址访问**启用 HTTP Cookie。其他设备的浏览器无法连接到服务器的 `127.0.0.1`。远程访问必须配置 HTTPS 反向代理、精确的 `NEXA_PUBLIC_ORIGIN` 及 `NEXA_ALLOW_HTTP_COOKIE=false`。不可将 HTTP 默认配置暴露到互联网；详见[部署指南（繁體中文）](docs/zh-Hant/deployment.md)。

**更新与存储。** `latest` 跟随成功的稳定发行版本，`up` 会拉取所选镜像，但不是后台自动更新器。若要控制升级，可在 `.env` 将 `NEXA_IMAGE` 固定为已存在的版本，例如 `ghcr.io/ame1973/nexa-home:1.5.0`，或不可变的索引 digest。命名数据卷会持久保存 `/data`。**升级前先备份，普通更新不可使用 `docker compose down --volumes`。** 切换现有安装方式前，请先阅读部署指南。

**升级到 1.5.0。** 旧数据库迁移到结构版本 5 时会创建私有的迁移前数据库快照；快照包含验证状态，但不含图片资源，也不是数据卷外的备份。升级前请导出包含图片的配置，并在应用程序停止后创建完整数据归档。回退旧版时，须使用兼容的旧版本恢复升级前归档。详见[备份与恢复（繁體中文）](docs/zh-Hant/backup-and-recovery.md#升級流程)。

## 使用启动器

1. 打开「**管理**」（Manage），以名称和主要 HTTP(S) 网址添加服务。
2. 选择内置图标或上传本地图标。位图尺寸不得超过 512 × 512，每次上传最多 1 MiB。上传的 JPG/JPEG 会应用 EXIF 方向，移除元数据，并以 PNG 格式保存和备份。JPEG 支持需要包含此功能的构建版本；旧镜像仍会拒绝此类上传。
3. 可选择分类、设置最多 20 个标签、加入收藏，或隐藏服务／分类。
4. 在首页搜索名称、描述、分类或标签。按 `/` 或 <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd> 聚焦搜索框。搜索时按 <kbd>Enter</kbd> 打开第一个结果；使用上下方向键聚焦其他结果，再按 <kbd>Enter</kbd> 打开。按 <kbd>Esc</kbd> 返回搜索框，再按一次可清除搜索。
5. 在管理界面中，选择手动排序，并清除文本／标签／可见性筛选后即可重新排序。明确的上移／下移控件支持键盘与移动设备；编辑服务时，也可将它移至尚无服务的分类。
6. 使用调色板按钮分别选择主题配色、首页布局、玻璃效果与可选的个人背景。太阳／月亮菜单控制深色／浅色／系统模式。个人风格与图片保存在浏览器，**管理 → 外观**则设置共享默认值。这些选项需要包含独立布局／背景功能的构建版本；较早的 `1.0.1` 镜像没有此功能。图片限制、主题库／JSON／CSS 操作，以及不绕过登录的 `/?appearance=safe` 恢复方式，请见[主题与高级 CSS（繁體中文）](docs/zh-Hant/themes.md)。
7. 若要监控服务，请编辑服务、启用「**监控此服务**」，并另外输入可信任的 HTTP(S) 健康检查网址与间隔。检查默认停用；启用后立即检查，之后每次完成再等待 30–86400 秒（默认 60 秒）。只有 2xx 响应视为可用，不跟随重定向。首页显示可用、不可用或状态未知；管理员可查看近期健康事件，但系统不计算正常运行时间。
8. 使用包含备用链接保护功能的构建版本时，已登录的管理员可在可见服务卡片下方选择已保存的 LAN 或 WAN 链接。卡片本身仍会打开主要网址，每个链接均遵循服务的新标签页／当前标签页设置。系统不会自动切换网络，也不会从服务器探测已保存的服务链接。访客不会收到 LAN／WAN 链接；旧构建版本的公开 API 可能会暴露这些链接。

从 **v1.5.0** 起，选择首页的分类或「收藏」标题，可收起或展开内容。公开站点会在当前浏览器记住此偏好；私有站点仅在内存中保留，重新加载后会重置。两者都不包含在可移植备份中；搜索仍会找到已收起的服务。

在 **v1.5.0 或更新版本**，可选择页面底部的「**安装应用**」，或使用浏览器的安装菜单。iPhone／iPad 可在 Safari 选择分享 → 添加到主屏幕。安装不提供离线访问，也不会绕过登录；远程设备仍须使用 HTTPS。`1.4.0` 等旧版本不包含此功能。

在 **v1.5.0 或更新版本**的「**管理 → 服务**」选择单行或当前页面，可经确认后批量更改分类、可见性，或添加／移除标签。选择会跨页面保留；所有更改一起成功或一起取消。如果所选服务已在其他会话中更改，请重新加载并重新选择。移动或显示服务可能使其出现在公开主页。

在 **v1.5.0 或更新版本**，于管理界面打开服务并展开「**近期健康事件**」。管理员也可查看隐藏服务。事件最多保留七天、全站最多 10,000 条；每个服务页面最多显示最近 100 条。监控启动、重启与停用会标记未知边界，未监控时段不能视为已测量的运行时间。可移植备份不含历史，恢复配置会清除原有历史；停机后的完整数据归档则包含历史。

在 **v1.5.0 或更新版本**，运维者可配置可信 Webhook，并在「**管理 → 通知**」查看状态或发送测试。接收端会获得服务名称与 ID，包括隐藏服务。通知仅尽力发送、不会重试；配置方法、隐私与限制请见[部署文档（繁體中文）](docs/zh-Hant/deployment.md#可選的故障通知)。`1.4.0` 等旧版本不包含此功能。

检查从服务器或容器发出，不是从浏览器发出；容器的回环地址不是主机。繁忙队列可能延迟检查，首页约每 15 秒更新结果。公开页面只显示可见分类中可见服务的状态；隐藏服务仍可能被检查。检查网址不公开，但会包含在备份中。使用包含管理员诊断功能的构建版本时，重新打开受监控服务即可查看已保存配置的最新检查、时间与经过简化的失败原因或 HTTP 状态码，隐藏服务也适用。编辑表单后，必须保存才会更改已保存的检查配置。请勿在网址中放入机密，并先阅读[网络与恢复安全说明（繁體中文）](SECURITY.zh-Hant.md#內容與網路邊界)。

服务健康检查需要包含此功能的构建或发行版本。较早的 `1.0.1` 镜像尚未提供此功能；更改设置不会为旧镜像加入新功能。

公开模式只会显示可见分类中的可见服务，以及这些服务实际需要的分类／标签。私有模式会在返回服务数据或私有图标前要求登录。更改密码会撤销所有会话，包括当前会话。配置采用修订版本检查；冲突的草稿会保留，直到明确重新加载。

| 管理服务                                                                | 手机画面                                                                   |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| ![Nexa Home 管理画面，显示示例服务](site/images/management-zh-Hans.png) | ![Nexa Home 手机启动器，显示示例服务](site/images/home-mobile-zh-Hans.png) |

## 界面语言

使用页首的地球图标即可立即切换。语言与个人外观偏好保留在当前浏览器；其余产品操作手册提供**英文与繁体中文版**。

繁體中文 · 简体中文 · English · 日本語 · 한국어 · Español · Français · Deutsch · Português (Brasil) · Русский · العربية · हिन्दी

<details>
<summary>语言代码、自动检测与从右至左布局</summary>

每个语言选项都以该语言的自称显示：

| 语言               | Locale    |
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

已保存的浏览器偏好优先。否则，会按浏览器的语言顺序选择第一个支持的语言；都不匹配时使用繁体中文。明确指定的中文书写系统优先于地区：`zh-Hant` 保持繁体，`zh-Hans` 保持简体。台湾、香港与澳门默认使用繁体；普通中文、中国大陆、新加坡与马来西亚默认使用简体。葡萄牙语偏好使用巴西葡萄牙语翻译。

阿拉伯语会将布局及键盘方向切换为从右至左，涵盖导航、对话框、菜单与控件。网址及十六进制色码保持从左至右；用户输入的名称和描述不会被翻译。切换回其他语言会恢复从左至右。语言与个人外观偏好不是共享站点设置，也不会进入可移植备份。管理员设置的站点外观默认值、自定义颜色与 CSS 则是共享设置，会包含在备份中。

内置界面使用**浏览器所在设备**的系统字体，不会下载网页字体。精简 Linux 客户端必须具有所显示文字的字体，包括中日韩、阿拉伯语及天城文。若文字缺字或显示方框，应在客户端提供合适的系统字体，而不是更改服务器或 scratch 容器。

</details>

## 备份与恢复

使用「**管理 → 备份 → 导出备份**」（Manage → Backup → Export backup）。保持启用「**包含图标与站点背景图片**」（Include icons and site background），才能获得完整可恢复的副本。备份包含私人名称与网址，请妥善保护，并在应用程序数据目录之外另存副本。管理员凭据、会话、速率限制状态与审计历史不会导出。

在 **v1.5.0 或更新版本**，总览与备份页面会显示此浏览器上次开始导出含图片备份的时间，并在 30 天后建议重新导出。本地提醒无法确认文件已保存、加密、可恢复或已有异地副本；其他浏览器各自保存记录。详见[备份与恢复（繁體中文）](docs/zh-Hant/backup-and-recovery.md#可攜式匯出與還原)。

**v1.5.0** 导出**备份版本 4**，包含健康检查配置、共享布局／背景、自定义颜色与 CSS，并继续支持版本 1–3 导入。仅属于浏览器的风格、个人背景、主题库与健康检查结果不会导出。请只恢复可信任的备份：成功恢复后，已启用的健康检查会恢复并连接至配置目标。请审查导入的 CSS，并保留完整升级前备份以便回退旧版；详见[主题与兼容性（繁體中文）](docs/zh-Hant/themes.md)。

<details>
<summary>恢复步骤、大小限制与保留内容</summary>

1. 选择 UTF-8 编码的 Nexa Home JSON 备份，最多 16 MiB。
2. 验证备份，检查实体数量与配置变更警告。包含扩展预览的构建版本也会显示访问模式及已启用的健康检查目标（包含隐藏服务），但不会连接这些目标。
3. 明确确认替换，再选择「**替换配置**」（Replace configuration）。

恢复会替换服务、分类、标签、外观与图标，但保留当前的管理员、会话与审计历史。预览绑定当前会话，五分钟后过期，而且即使提交失败也只能使用一次。重试前请重新验证。验证会在替换前拒绝未知／重复 JSON 字段、无效引用或 ID、不安全内容、不支持的版本，以及过大的数据关联。

所有接受的配置必须符合 **16 MiB 完整导出上限，包含图标与背景 base64 的精确展开大小**。超出可移植大小预算的写入会以 `409 LIMIT_EXCEEDED` 原子性失败，不会部分写入。其他上限为服务、分类、标签各 5000 条；图标 1024 个；排序位置必须为非负的 32 位有符号整数。若不含图片的导出仍引用被省略的图标或站点背景，便无法恢复。

</details>

> [!IMPORTANT]
> 请勿复制运行中的 SQLite／WAL 数据库作为备份。优先使用可移植导出，或先停止进程再复制完整数据目录。完整数据卷备份与凭据丢失恢复请见[备份、升级与恢复指南（繁體中文）](docs/zh-Hant/backup-and-recovery.md)。

## 文档导航

| 指南                                                          | 内容                                                               |
| ------------------------------------------------------------- | ------------------------------------------------------------------ |
| [部署（繁體中文）](docs/zh-Hant/deployment.md)                | Docker、HTTPS 反向代理、存储与故障排查。                           |
| [备份与恢复（繁體中文）](docs/zh-Hant/backup-and-recovery.md) | 可移植导出、完整备份、升级、版本回退与凭据丢失恢复。               |
| [主题与高级 CSS（繁體中文）](docs/zh-Hant/themes.md)          | 五套风格、自定义颜色、浏览器主题库、任意 CSS 与安全恢复。          |
| [安全说明（繁體中文）](SECURITY.zh-Hant.md)                   | 访问边界、会话处理、依赖检查与经过审查的公告政策。                 |
| [更新记录（繁體中文）](CHANGELOG.zh-Hant.md)                  | 项目变更与 [1.0.0 版本说明](docs/zh-Hant/release-notes-1.0.0.md)。 |
| [HTTP API](api/openapi.yaml)                                  | 用于生成 JSON 与 TypeScript 定义的 OpenAPI 契约。                  |

> [!NOTE]
> 原始镜像扫描仍保留未使用的 OpenPGP 模块公告。经过审查的例外仅限特定路径与版本，于 **2027-02-01** 到期，且只有在没有直接或传递运行时依赖使用 OpenPGP 时才有效。其他发现仍会使检查失败；完整政策请见[安全说明（繁體中文）](SECURITY.zh-Hant.md)。

## 自托管参考

<details>
<summary>本地 Docker 构建、独立可执行文件、配置、存储与维护</summary>

### Docker 部署

若要在本地构建镜像，请从可信任的源代码工作目录开始。将 `deploy/.env.example` 复制为已被 Git 忽略的 `deploy/.env`，并配置精确的公开 Origin。进行隔离的回环地址测试时，使用 `NEXA_PUBLIC_ORIGIN=http://127.0.0.1:8080`，并明确设置 `NEXA_ALLOW_HTTP_COOKIE=true`。远程访问则应配置可信任的 HTTPS 反向代理，并将此标志保持为 `false`。

```sh
cp deploy/.env.example deploy/.env
# Edit deploy/.env for your own HTTPS domain or the isolated HTTP values above.
docker compose --env-file deploy/.env -f deploy/compose.yaml up --detach --build --wait
docker compose --env-file deploy/.env -f deploy/compose.yaml exec -T nexa-home /nexa-home healthcheck
```

默认只绑定 **127.0.0.1:8080**，而非所有 NAS 网络接口。命名数据卷会持久保存 `/data`；普通升级时应保持相同的项目名称。镜像以 UID／GID `10001:10001` 运行，采用只读根文件系统、移除 capabilities、启用 no-new-privileges，且不含 shell 或 Node。Node／Go 只存在于构建阶段。Linux amd64 与 arm64 共用同一份 Dockerfile，构建器版本与镜像摘要均已固定。

在本地执行 `docker compose --env-file deploy/.env -f deploy/compose.yaml logs nexa-home` 读取一次性令牌，再于已配置的 Origin 打开 `/setup`。**请勿公开启动日志或令牌。** 远程浏览器无法连接到 NAS 的回环地址；使用其他设备前，请先配置代理，或明确配置隔离 LAN 的绑定地址。这些本地构建命令不会发布镜像或运行托管 CI。

### 从源代码构建

在 Linux 上使用 Node.js 24 系列的 24.14.1 或更新版本、npm，以及 `go.mod` 声明的 Go 工具链（Go 1.27.4）构建。Node 只用于构建与测试；产出的可执行文件内嵌前端，运行时不需要 Node。

```sh
npm ci --ignore-scripts
npm run build
./bin/nexa-home version
```

`npm run build:web` 会将编译后的前端写入 `internal/web/dist/`。运行会编译主程序或内嵌网页包的 Go 命令前，必须先完成此前端构建。请勿手动修改生成的包文件。浏览器包使用 `/static/`；`/assets/{id}` 保留给受保护的图标 API。

`npm run build` 依次使用明确的 `NEXA_BUILD_VERSION`、checkout 的确切版本 tag，或一致的开发包基准。

完成前端构建后，可交叉编译 Linux arm64 可执行文件：

```sh
VERSION=$(node scripts/release.mjs version) &&
  GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -trimpath \
    -ldflags "-X main.version=$VERSION" \
    -o bin/nexa-home-linux-arm64 ./cmd/nexa-home
```

### 在本地运行

以下为隔离的回环地址安装方式：

```sh
NEXA_LISTEN=127.0.0.1:8080 \
NEXA_DATA_DIR="$PWD/data" \
NEXA_PUBLIC_ORIGIN=http://127.0.0.1:8080 \
NEXA_ALLOW_HTTP_COOKIE=true \
./bin/nexa-home
```

打开 `http://127.0.0.1:8080/setup`。启动日志包含有效期为 30 分钟的一次性设置令牌。将它粘贴到遮蔽显示的设置字段，选择用户名，并创建 12–128 个字符的专用密码。设置流程不会创建默认账户或密码。初始化后即可登录管理服务。

**HTTP 会话 Cookie 仅是隔离可信 LAN 或回环测试的明确例外。请勿将此配置暴露到互联网。** 远程访问应在反向代理使用 HTTPS，配置精确的公开 Origin，并保持 `NEXA_ALLOW_HTTP_COOKIE=false`。Nexa Home 本身在代理后方以 HTTP 监听。

设置令牌只会输出到本地启动日志，即使日志级别设为 `error` 也是如此。请将启动日志视为敏感数据。任何 HTTP 端点都不会返回此令牌。重新启动尚未初始化的实例会生成新令牌；已初始化的实例不会生成设置令牌。

以 SIGTERM 或 Ctrl+C 停止进程。程序会先完成进行中的 HTTP 工作、关闭待处理的导入与存储资源，再释放数据目录的独占权。

### 配置

| 变量                           | 默认值         | 说明                                                                       |
| ------------------------------ | -------------- | -------------------------------------------------------------------------- |
| `NEXA_LISTEN`                  | `0.0.0.0:8080` | HTTP 监听地址，必须包含 1 至 65535 的端口                                  |
| `NEXA_DATA_DIR`                | `/data`        | 私有、持久性本地存储空间的绝对路径                                         |
| `NEXA_PUBLIC_ORIGIN`           | 未设置         | 精确的浏览器 Origin，例如 `https://home.example.com`；配置可信代理时为必填 |
| `NEXA_TRUSTED_PROXY_CIDRS`     | 空白           | 以逗号分隔的代理端网段；仅信任实际的反向代理                               |
| `NEXA_ALLOW_HTTP_COOKIE`       | `false`        | 仅供明确隔离的 HTTP 使用场景允许非安全 Cookie                              |
| `NEXA_NOTIFICATION_WEBHOOK`    | 空白           | 可选的可信 HTTPS Webhook；地址可能包含机密                                 |
| `NEXA_NOTIFICATION_ALLOW_HTTP` | `false`        | 仅在隔离的可信网络允许 HTTP Webhook                                        |
| `NEXA_LOG_LEVEL`               | `info`         | `debug`、`info`、`warn` 或 `error`                                         |
| `TZ`                           | 主机设置       | 不影响日志时间戳；日志始终使用 UTC                                         |

公开 Origin 不可包含应用程序路径或查询字符串。代理部署必须将应用程序发布在 Origin 根路径。转发的主机／协议标头不会改变应用程序信任的 Origin。只有经过配置的可信代理链尾段，才可提供转发的客户端 IP；信任所有地址的配置会被拒绝。程序不提供宽松的 CORS 配置。

### 数据所有权

运行进程的用户必须拥有数据目录。请采用私有权限：目录为 `0700`，数据库与锁定文件为 `0600`。现有路径若允许组／其他用户访问、数据路径是符号链接，或锁定文件具有多个硬链接，程序会拒绝使用，而不是默默更改权限。

目录包含：

- `nexa.db`，以及使用期间的 SQLite WAL／共享内存文件。
- `assets/`，存储经过验证、以内容寻址的图标文件。
- `.nexa.lock`，用于独占进程所有权的锁定文件。

同一数据目录只允许一个应用程序或离线维护命令拥有。请勿删除锁定文件来绕过所有权错误；进程退出时会自动释放锁定。请使用本地文件系统，不要使用实时同步的 SQLite 文件，或多写入者共享的 NAS 挂载。

更改服务分类时会保留服务，并更新来源与目标两个完整排序范围，包括隐藏服务。删除分类会保留其服务并移至「未分类」；因此，单独设为可见的服务可能变为公开。仍被引用的图标不可删除。

### 健康检查与维护

```sh
NEXA_LISTEN=127.0.0.1:8080 ./bin/nexa-home healthcheck
```

`/healthz` 报告进程是否存活；`/readyz` 检查数据库是否就绪。两者都不会返回设置令牌或配置数据。`healthcheck` 命令使用已配置的监听地址，不跟随重定向或环境代理；尚未就绪时会以非零状态退出。

检查数据目录前，请先停止服务器：

```sh
NEXA_DATA_DIR="$PWD/data" ./bin/nexa-home doctor
```

`doctor` 会检查已知结构版本、SQLite 完整性、外键、存储图标及背景的哈希／元数据与图像有效性。它不会创建管理员、初始化不存在的数据库，或清理孤立文件。

</details>

## 开发与验证

<details>
<summary>构建与测试命令及浏览器验证</summary>

```sh
npm run check:generated
npm run lint:api
npm run test:contract
npm run typecheck
npm run lint:web
npm run test:build
npm run test:security-policy
npm run test:docs
npm run test:site
npm run test:web
npm run build
npm run notices -- --check

go test -race -cover -count=1 ./...
go vet ./...

# A matching Playwright Chromium installation is required.
npm exec -- playwright install chromium
npm run test:e2e
```

**CI 与本地浏览器。** 分支、Pull Request 和不发布的计划使用较轻量的 amd64 检查；实际发布会验证原生 amd64／arm64 镜像、两种 Compose 及安全关卡。GitHub Actions 不会安装或运行 Chromium。发布前请在本地运行 `npm run test:e2e`；CI 无法强制确认本地已运行。`npm run test:site` 只检查静态结构与链接，不能替代浏览器渲染或无障碍测试。

浏览器测试会启动实际构建的 Go 可执行文件，每个测试使用新的私有目录，涵盖真实设置／登录、CRUD、完整排序范围、备份／恢复、CSP、会话撤销、响应式触控目标、真正的 axe 对比度检查，以及 1000 条服务的输入至绘制时间测量。为避免凭据进入产物，已禁用 trace、视频及自动失败截图；明确生成的截图只使用合成数据及空白凭据字段。

本地容器测试与镜像扫描需要支持按平台操作镜像的 Docker CLI 与 daemon：`image inspect --platform` 需要 API **1.49+**，`image save --platform` 需要 API **1.48+**。OCI 格式往返测试还需要 containerd 镜像存储及 `--output type=docker,oci-mediatypes=true`。原生构建命令请见[部署指南（繁體中文）](docs/zh-Hant/deployment.md)。这些是测试需求，不是运行预构建镜像的额外需求。

构建 Docker 镜像后，`npm run test:container` 会验证真实 Compose 部署、全新数据卷的冷备份恢复，以及含 Secure Cookie 与精确 Origin 检查的 HTTPS。测试需要 Docker／Compose、tar 与 OpenSSL，只会创建自己的隔离资源，且不会安装主机 CA 或特权模拟器。`npm run scan:image` 使用固定版本的 Trivy 扫描已保存的镜像，不会暴露 Docker daemon socket。未处理的发现会以非零状态报告并保持可见；经过审查的抑制项会在报告中保留理由与来源，报告仅存于本地且已被 Git 忽略。
HTTP 契约位于 [api/openapi.yaml](api/openapi.yaml)；生成的 JSON 与 TypeScript 会检查是否偏离来源。请勿手动修改生成的文件。

使用 `npm run dev:web` 启动 Vite 开发服务器。它的 `/api` 与 `/assets` 代理指向 `127.0.0.1:8080`；在此隔离开发场景中，应将 Go 进程的公开 Origin 设为 Vite 的 Origin，并明确允许 HTTP Cookie。生产环境不使用 Vite 或其开发服务器提供服务。

</details>

## 许可

Nexa Home 采用 [MIT 许可](LICENSE)。第三方依赖保留各自的许可。重新分发可执行文件或镜像时，请保留 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)；运行时镜像在 `/usr/share/licenses/nexa-home/` 包含这两份文件。`npm run notices -- --check` 会验证锁定依赖的清单与保留文本。许可原文不因本翻译而变更；阅读方式请见[第三方许可来源说明（繁體中文）](licenses/readme.zh-Hant.md)。
