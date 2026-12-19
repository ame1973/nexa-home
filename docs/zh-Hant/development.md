# 開發與驗證

[English](../development.md) | **繁體中文** | [简体中文](../zh-Hans/development.md) | [日本語](../ja/development.md)

## 參與貢獻

歡迎修正文件、校對翻譯、補充服務範本或改善程式碼。先從你想解決的問題著手。

| 工作 | 來源 | 建議先執行的檢查 |
| --- | --- | --- |
| 修正文件或網站 | [README](../../readme.zh-Hant.md)、[使用指南](user-guide.md)、[網站](../../site/) | `npm run test:docs`、`npm run test:site` |
| 更新服務範本 | [服務目錄維護說明](service-catalog.md#資料夾結構與維護) | `npm run catalog:build`、`npm run test:build` |
| 修改介面或翻譯 | [前端](../../apps/web/src/)、[語言檔](../../apps/web/src/locales/) | `npm run typecheck`、`npm run lint:web`、`npm run test:web` |
| 修改 HTTP API | [OpenAPI 契約](../../api/openapi.yaml)、[後端](../../internal/) | `npm run generate`、`npm run lint:api`、`npm run test:contract` |
| 修改 Go 程式碼 | [執行檔入口](../../cmd/nexa-home/)、[內部套件](../../internal/) | `npm run build:web` 後執行 `go test ./api/... ./cmd/... ./db/... ./internal/...` |

1. 使用 Linux，在原始碼根目錄依照[建置步驟](#從原始碼建置)安裝相依套件。文件檢查會用到 `sh`。
2. 建立分支，讓每個 Pull Request 聚焦於一項變更。更新文件時，請同步其他語言版本的章節與操作範例。
3. 說明解決的問題、重現方式及已執行的檢查。介面截圖請使用範例資料。

回報錯誤時，請附上版本、部署方式、重現步驟、預期與實際結果。疑似安全漏洞請依[安全政策](../../SECURITY.zh-Hant.md#支援範圍與通報)私下通報。請勿公開啟動日誌、權杖、私人網址或備份。

## 從原始碼建置

在 Linux 上使用 npm、[package.json](../../package.json) 指定的 Node.js 版本（目前為 26.15.0 以上的 26.x），以及 [go.mod](../../go.mod) 宣告的 Go 工具鏈建置。Node 只用於建置與測試；產出的執行檔內嵌前端，執行時不需要 Node。

```sh
npm ci --ignore-scripts
npm run build
./bin/nexa-home version
```

`npm run build:web` 會將編譯後的前端寫入 `internal/web/dist/`。執行會編譯主程式或內嵌網頁套件的 Go 命令前，必須先完成此前端建置。請勿手動修改產生的套件檔。瀏覽器套件使用 `/static/`；`/assets/{id}` 保留給受保護的圖示 API。

`npm run build` 依序使用明確的 `NEXA_BUILD_VERSION`、checkout 的確切版本 tag，或一致的開發套件基準。私有儲存與本機啟動方式請見[部署指南](deployment.md#原生執行檔)。

完成前端建置後，可交叉編譯 Linux arm64 執行檔：

```sh
VERSION=$(node scripts/release.mjs version) &&
  GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -trimpath \
    -ldflags "-X main.version=$VERSION" \
    -o bin/nexa-home-linux-arm64 ./cmd/nexa-home
```

## 本機前端開發

建置後，在第一個終端機啟動 Go 後端。請以一般使用者身分執行，使用獨立的開發資料目錄。

```sh
mkdir -p -m 700 "$PWD/.local/nexa-dev" &&
NEXA_LISTEN=127.0.0.1:8080 \
NEXA_DATA_DIR="$PWD/.local/nexa-dev" \
NEXA_PUBLIC_ORIGIN=http://127.0.0.1:5173 \
NEXA_ALLOW_HTTP_COOKIE=true \
./bin/nexa-home
```

在另一個終端機執行 `npm run dev:web`。確認 Vite 顯示的網址為 `http://127.0.0.1:5173`，然後開啟 <http://127.0.0.1:5173/setup>，使用後端終端機的一次性權杖建立管理員。若 Vite 選用其他連接埠，請將 `NEXA_PUBLIC_ORIGIN` 改為實際網址並重新啟動後端。

Vite 會將 `/api` 與 `/assets` 轉送至 `127.0.0.1:8080`。此 HTTP 設定僅供本機開發使用。正式部署請使用[內嵌前端的執行檔](deployment.md#原生執行檔)。

## 測試與瀏覽器驗證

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

Go 檢查涵蓋 `api/`、`cmd/`、`db/` 與 `internal/`，不掃描根目錄的 `node_modules/`。新增 Go 根目錄時，請同步更新 CI 檢查範圍。

### 瀏覽器測試

分支、Pull Request 與不發布的規劃使用較輕量的 amd64 檢查；實際發佈會驗證原生 amd64／arm64 映像、兩種 Compose 及安全關卡。GitHub Actions 不會安裝或執行 Chromium。日常可執行 `npm run test:e2e:smoke`；發佈前仍須執行完整的 `npm run test:e2e`，CI 無法強制確認本機已執行。`npm run test:site` 只檢查靜態結構與連結，不能取代瀏覽器繪製或無障礙測試。

瀏覽器測試會啟動實際建置的 Go 執行檔，每個測試使用新的私有目錄，涵蓋真實設定／登入、CRUD、完整排序範圍、備份／還原、CSP、工作階段撤銷、響應式觸控目標、真正的 axe 對比檢查，以及 1000 筆服務的輸入至繪製時間量測。為避免憑證進入產物，已停用 trace、影片及自動失敗截圖；明確產生的截圖只使用合成資料及空白憑證欄位。

若要使用三種 Playwright 引擎測試本機啟動模式，請先安裝相符瀏覽器及所需的主機函式庫，再於建置程式後執行此專項測試。WebKit 不能取代實際 Safari 測試：

```sh
npm exec -- playwright install chromium firefox webkit
npm exec -- playwright test e2e/local.spec.ts --browser=all
```

### 容器測試與映像掃描

本機容器測試與映像掃描需要支援依平台操作映像的 Docker CLI 與 daemon：`image inspect --platform` 需要 API **1.49+**，`image save --platform` 需要 API **1.48+**。OCI 格式往返測試還需要 containerd 映像儲存及 `--output type=docker,oci-mediatypes=true`。原生建置命令請見[部署指南](deployment.md)。這些是測試需求，不是執行預建置映像的額外需求。

建置 Docker 映像後，`npm run test:container` 會驗證本機模式啟動與資料持久化、真實 Compose 部署、全新資料卷的冷備份復原，以及含 Secure Cookie 與精確 Origin 檢查的 HTTPS。測試需要 Docker／Compose、tar 與 OpenSSL，只會建立自己的隔離資源，且不會安裝主機 CA 或特權模擬器。`npm run scan:image` 使用固定版本的 Trivy 掃描已儲存的映像，不會暴露 Docker daemon socket。未處理的發現會以非零狀態回報並保持可見；經審查的抑制項目會在報告中保留理由與來源，報告僅存於本機且已被 Git 忽略。

### 產生 API 檔案

HTTP 契約位於 [api/openapi.yaml](../../api/openapi.yaml)；產生的 JSON 與 TypeScript 會檢查是否偏離來源。修改契約後，請執行 `npm run generate` 並檢查產生的差異。在乾淨的工作目錄執行 `npm run check:generated`，可確認產生的檔案與契約一致。
