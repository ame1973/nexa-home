# 开发与验证

[English](../development.md) | [繁體中文](../zh-Hant/development.md) | **简体中文** | [日本語](../ja/development.md)

## 参与贡献

欢迎修正文档、校对翻译、补充服务模板或改善代码。先从你想解决的问题着手。

| 工作 | 来源 | 建议先运行的检查 |
| --- | --- | --- |
| 修正文档或网站 | [README](../../readme.zh-Hans.md)、[使用指南](user-guide.md)、[网站](../../site/) | `npm run test:docs`、`npm run test:site` |
| 更新服务模板 | [服务目录维护说明](service-catalog.md#文件夹结构与维护) | `npm run catalog:build`、`npm run test:build` |
| 修改界面或翻译 | [前端](../../apps/web/src/)、[语言文件](../../apps/web/src/locales/) | `npm run typecheck`、`npm run lint:web`、`npm run test:web` |
| 修改 HTTP API | [OpenAPI 契约](../../api/openapi.yaml)、[后端](../../internal/) | `npm run generate`、`npm run lint:api`、`npm run test:contract` |
| 修改 Go 代码 | [可执行文件入口](../../cmd/nexa-home/)、[内部包](../../internal/) | `npm run build:web` 后运行 `go test ./api/... ./cmd/... ./db/... ./internal/...` |

1. 使用 Linux，在源代码根目录依照[构建步骤](#从源代码构建)安装依赖包。文档检查会用到 `sh`。
2. 创建分支，让每个 Pull Request 聚焦于一项更改。更新文档时，请同步其他语言版本的章节与操作示例。
3. 说明解决的问题、重现方式及已运行的检查。界面截图请使用示例数据。

报告错误时，请附上版本、部署方式、重现步骤、预期与实际结果。疑似安全漏洞请依[安全政策](../../SECURITY.zh-Hans.md#适用范围与报告方式)私下报告。请勿公开启动日志、令牌、私人网址或备份。

## 从源代码构建

在 Linux 上使用 npm、[package.json](../../package.json) 指定的 Node.js 版本（目前为 26.15.0 以上的 26.x），以及 [go.mod](../../go.mod) 声明的 Go 工具链构建。Node 只用于构建与测试；产出的可执行文件内嵌前端，运行时不需要 Node。

```sh
npm ci --ignore-scripts
npm run build
./bin/nexa-home version
```

`npm run build:web` 会将编译后的前端写入 `internal/web/dist/`。运行会编译主程序或内嵌网页包的 Go 命令前，必须先完成此前端构建。请勿手动修改生成的包档。浏览器包使用 `/static/`；`/assets/{id}` 保留给受保护的图标 API。

`npm run build` 依序使用明确的 `NEXA_BUILD_VERSION`、checkout 的确切版本 tag，或一致的开发包基准。私有保存与本机启动方式请见[部署指南](deployment.md#原生可执行文件)。

完成前端构建后，可交叉编译 Linux arm64 可执行文件：

```sh
VERSION=$(node scripts/release.mjs version) &&
  GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -trimpath \
    -ldflags "-X main.version=$VERSION" \
    -o bin/nexa-home-linux-arm64 ./cmd/nexa-home
```

## 本机前端开发

构建后，在第一个终端机启动 Go 后端。请以一般用户身份运行，使用独立的开发数据目录。

```sh
mkdir -p -m 700 "$PWD/.local/nexa-dev" &&
NEXA_LISTEN=127.0.0.1:8080 \
NEXA_DATA_DIR="$PWD/.local/nexa-dev" \
NEXA_PUBLIC_ORIGIN=http://127.0.0.1:5173 \
NEXA_ALLOW_HTTP_COOKIE=true \
./bin/nexa-home
```

在另一个终端机运行 `npm run dev:web`。确认 Vite 显示的网址为 `http://127.0.0.1:5173`，然后打开 <http://127.0.0.1:5173/setup>，使用后端终端机的一次性令牌创建管理员。若 Vite 选用其他端口，请将 `NEXA_PUBLIC_ORIGIN` 改为实际网址并重启后端。

Vite 会将 `/api` 与 `/assets` 转发至 `127.0.0.1:8080`。此 HTTP 设置仅供本机开发使用。正式部署请使用[内嵌前端的可执行文件](deployment.md#原生可执行文件)。

## 测试与浏览器验证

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

go test -race -cover -count=1 ./api/... ./cmd/... ./db/... ./internal/...
go vet ./api/... ./cmd/... ./db/... ./internal/...

# A matching Playwright Chromium installation is required.
npm exec -- playwright install chromium
npm run test:e2e:smoke
npm run test:e2e
```

Go 检查覆盖 `api/`、`cmd/`、`db/` 和 `internal/`。添加 Go 源码根目录时，请同步更新 CI 的检查范围。

### 浏览器测试

分支、Pull Request 与不发布的规划使用较轻量的 amd64 检查；实际发布会验证原生 amd64／arm64 镜像、两种 Compose 及安全关卡。日常可用 `npm run test:e2e:smoke` 快速验证。GitHub Actions 不会安装或运行 Chromium。发布前请在本机运行 `npm run test:e2e`；CI 无法强制确认本机已运行。`npm run test:site` 只检查静态结构与链接，不能取代浏览器绘制或无障碍测试。

浏览器测试会启动实际构建的 Go 可执行文件，每个测试使用新的私有目录，涵盖真实设置／登录、CRUD、完整排序范围、备份／恢复、CSP、会话撤销、响应式触摸目标、真正的 axe 对比检查，以及 1000 条服务的输入至绘制时间量测。为避免凭证进入产物，已禁用 trace、视频及自动失败截图；明确生成的截图只使用合成数据及空白凭证字段。

若要使用三种 Playwright 引擎测试本机启动模式，请先安装匹配浏览器及所需的主机函数库，再于构建程序后运行此专项测试。WebKit 不能取代实际 Safari 测试：

```sh
npm exec -- playwright install chromium firefox webkit
npm exec -- playwright test e2e/local.spec.ts --browser=all
```

### 容器测试与镜像扫描

本机容器测试与镜像扫描需要支持按平台操作镜像的 Docker CLI 与 daemon：`image inspect --platform` 需要 API **1.49+**，`image save --platform` 需要 API **1.48+**。OCI 格式往返测试还需要 containerd 镜像存储及 `--output type=docker,oci-mediatypes=true`。原生构建命令请见[部署指南](deployment.md)。这些是测试需求，不是运行预构建镜像的额外需求。

构建 Docker 镜像后，`npm run test:container` 会验证本机模式启动与数据持久化、真实 Compose 部署、全新数据卷的冷备份恢复，以及含 Secure Cookie 与精确 Origin 检查的 HTTPS。测试需要 Docker／Compose、tar 与 OpenSSL，只会创建自己的隔离资源，且不会安装主机 CA 或特权模拟器。`npm run scan:image` 使用固定版本的 Trivy 扫描已保存的镜像，不会暴露 Docker daemon socket。未处理的发现会以非零状态报告并保持可见；经审查的抑制项目会在报告中保留理由与来源，报告仅存在本机且已被 Git 忽略。

### 生成 API 文件

HTTP 契约位于 [api/openapi.yaml](../../api/openapi.yaml)；生成的 JSON 与 TypeScript 会检查是否偏离来源。修改契约后，请运行 `npm run generate` 并检查生成的差异。在干净的工作目录运行 `npm run check:generated`，可确认生成的文件与契约一致。
