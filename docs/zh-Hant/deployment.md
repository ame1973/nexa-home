# 部署

[English](../deployment.md) | **繁體中文** | [简体中文](../zh-Hans/deployment.md) | [日本語](../ja/deployment.md)

| 需求 | 操作指南 |
| --- | --- |
| 在這台電腦試用 | [啟動預建置映像](#預建置映像快速啟動) |
| 長期執行容器 | [Docker run 設定](#docker-run-設定詳解)或 [Compose 快速啟動](#compose-替代方案) |
| 調整 Compose 設定 | [映像、環境變數與儲存](#docker-compose) |
| 執行 Linux 原生程式 | [驗證下載檔案](#發行版本下載與驗證)，再[於本機執行](#在本機執行) |
| 從其他裝置連線 | [HTTPS 與代理信任](#https-與代理信任) |
| 跨專案監控容器 | [Docker 服務健康檢查](#docker-服務健康檢查)與[故障通知](#可選的故障通知) |
| 更新既有安裝 | [備份與升級流程](backup-and-recovery.md#升級流程)，再依 [Docker run 更新步驟](#更新-docker-run-安裝)替換容器 |
| 排查問題 | [常見問題](#常見問題) |

## 先決條件

- **主機**可使用 Linux `amd64`（x86-64）、`arm64`（AArch64）或支援 Linux 容器的 Docker。
- **Docker** 回送位址範例需要 Engine 28.0 或更新版本。舊版可能讓同一網段存取發布至 localhost 的連接埠，請升級或另行確保網路隔離。
- **Compose** 範例與測試需要 v2.24.4 或更新版本。使用預建置映像時，只需 Docker 即可啟動。
- **儲存空間**請使用私有、可寫入且持久保存的本機磁碟。請勿將使用中的 SQLite 放在 NFS、SMB、同步資料夾或多寫入者共用的資料卷。
- **遠端存取**需要 HTTPS 反向代理與可信任憑證，並以防火牆防止直接連線至後端。

可使用已發布的映像或[從原始碼建置](development.md#從原始碼建置)。以 Docker 建置時，BuildKit 會自動取得固定版本的 Node 與 Go 建置器映像。建置結果只會留在本機。

## 預建置映像快速啟動

以下適用於瀏覽器與服務位於同一主機的**全新安裝**。請使用支援 `serve-local` 的已發布 Linux amd64／arm64 映像；較舊映像不支援此模式。映像會自動選擇主機架構：

```sh
docker run -d --pull always \
  --name nexa-home \
  -p 127.0.0.1:8080:8080 \
  -v nexa-home-data:/data \
  ghcr.io/ame1973/nexa-home:latest \
  serve-local
```

`--pull always` 會在建立容器前取得目前映像。`serve-local` 預設將 Origin 固定為 `http://127.0.0.1:8080`，並明確啟用 HTTP Cookie，不影響一般 `serve` 的預設值。若較舊映像顯示未知命令，請使用包含此模式的發行版本，或使用下方的加固替代方案。快速開始使用 Docker 預設 bridge：即使主機發布的連接埠僅綁定回送位址，同一網路的其他容器及 Docker／主機管理員仍可連到後端。

容器啟動後，可用下列命令檢查是否就緒。若仍在啟動中，請稍候再試：

```sh
docker exec nexa-home /nexa-home healthcheck
```

在**同一主機**開啟 `http://127.0.0.1:8080/setup`，並僅在自己的本機終端讀取一次性設定權杖：

```sh
docker logs nexa-home
```

請勿公開啟動日誌或權杖。系統沒有預設管理員／密碼。權杖 30 分鐘後到期；重新啟動尚未初始化的服務會產生新權杖。

此範例僅為**隔離的回送位址存取**明確啟用 HTTP Cookie。其他裝置的瀏覽器無法連到伺服器的 `127.0.0.1`。遠端存取必須使用一般 `serve`，依下方說明設定 HTTPS 代理、精確的 HTTPS `NEXA_PUBLIC_ORIGIN` 及 `NEXA_ALLOW_HTTP_COOKIE=false`，並維持後端私有。不可將 HTTP 預設設定暴露至網際網路。

若使用其他本機主機連接埠，請修改發布連接埠，並將 `NEXA_PUBLIC_ORIGIN` 設為相符的回送 HTTP Origin。`serve-local` 拒絕非回送 Origin 與可信任代理；原生執行檔預設只在回送位址接聽。映像會在容器介面接聽，因此主機發布連接埠仍須綁定回送位址。

`nexa-home-data` 是具名資料卷，替換容器後仍會保留 `/data`。此精簡範例未設定自動重啟或延長停止等待時間；請參考下方加固替代方案。`latest` 標籤可能隨穩定版本更新；拉取新映像不會自動更新既有容器。變更版本或部署方式前，請保留資料卷並建立[完整備份](backup-and-recovery.md)。若要控制升級，請選擇經審查的發行版本，或使用該版本已驗證 `image-digest.txt` 中的不可變參照。

**既有安裝：** 此全新安裝的資料卷與提供的 Compose 資料卷 `nexa-home_nexa_data` 不同。切換前請建立可攜式及完整停機備份、停止既有服務，並確認其確切資料卷。若要沿用它，只需將範例的資料卷名稱換成已確認的名稱。不可讓兩個寫入者共用同一資料卷。若意外看到首次設定畫面，應停止並檢查掛載，而不是初始化空的安裝。

## Docker run 設定詳解

若要長期在本機運行，可使用這個加固的快速開始**替代方案**。此範例使用映像預設的 `serve` 命令及明確的 HTTP 設定，也適用於較舊映像。不可讓兩個範例同時使用同一份資料；替換既有容器前請依照下方更新與備份說明操作。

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

拉取映像與建立網路都成功後才會啟動容器。`nexa-home-net` 是專用 bridge，只應連接 Nexa Home 與可信任代理，因為已連接的容器及 Docker／主機管理員可連到後端；此網路不限制向外發送的健康檢查。若網路已存在，請先檢查成員，明確沿用可信任的專用網路，不要加入無關網路。

下列選項可依主機調整，但更改指令不會修改既有容器；請先備份資料，再依[更新流程](#更新-docker-run-安裝)重新建立容器。

| 選項 | 用途 |
| --- | --- |
| `--pull never` | 明確拉取成功後，使用本機剛取得的映像，而非隱式拉取另一個映像。 |
| `--network nexa-home-net` | 連接專用 bridge；只應讓可信任容器加入。Docker／主機管理員及已連接的容器可連到後端，此網路不限制向外發送的健康檢查。 |
| `--publish 127.0.0.1:8080:8080` | 只在 Docker 主機的回送位址發布連接埠；請依上方先決條件使用 Docker Engine 28.0 或更新版本。 |
| `NEXA_PUBLIC_ORIGIN` 與 `NEXA_ALLOW_HTTP_COOKIE` | 設定瀏覽器實際使用的本機 Origin，並明確允許此隔離範例的 HTTP 工作階段 Cookie。遠端安裝需要 HTTPS 與安全 Cookie。 |
| `--volume nexa-home-data:/data` | 在容器之外持久保存應用程式資料。切換安裝前請備份資料卷，不可讓兩個寫入者共用。 |
| `--read-only` 與 `--tmpfs /tmp:...` | 將容器根檔案系統設為唯讀，並提供 16 MiB 的暫存 `/tmp`；獨立的資料卷仍可寫入。 |
| `--cap-drop ALL` 與 `--security-opt no-new-privileges` | 移除 Linux capabilities，並防止容器程序取得額外權限。 |
| `--pids-limit 128` 與 `--memory 512m` | 限制容器程序數與記憶體；可依主機調整，變更後請測試匯入等操作。 |
| `--restart unless-stopped` | 設定 Docker 自動重啟容器，除非容器已被明確停止。 |
| `--stop-timeout 40` | 在 Docker 強制停止容器前，為程式最多 30 秒的 HTTP 關機收尾保留時間。 |
| `--log-driver json-file` 與 `--log-opt` | 設定 JSON 日誌驅動程式，並依範例的大小與數量限制輪替。日誌可能含設定權杖，請妥善保護。 |

遠端存取請見 [HTTPS 與代理信任](#https-與代理信任)，持久儲存選項請見[儲存與綁定掛載](#儲存與綁定掛載)。

## 更新 Docker run 安裝

更新前請匯出含圖片的可攜式備份、建立完整停機備份，並記錄既有映像與容器設定。請先閱讀[升級流程](backup-and-recovery.md#升級流程)。若容器名稱為 `nexa-home`，先拉取新映像、停止舊容器，並將它改為不同名稱，而非刪除：

```sh
docker pull ghcr.io/ame1973/nexa-home:latest &&
docker stop --time 40 nexa-home &&
docker rename nexa-home nexa-home-previous
```

若 `nexa-home-previous` 已存在，請選擇其他未使用的名稱，不可覆寫。拉取失敗時舊服務會繼續執行；停止後發生的失敗則會使它保持停止。明確指定 40 秒停止等待時間，讓使用精簡範例的舊容器也能等待請求完成。依照原有設定重新建立容器：基本本機安裝使用快速開始指令，將 `--pull always` 改為 `--pull never` 以沿用剛拉取的映像；加固安裝使用其 `docker run` 指令並沿用既有專用網路。保留**相同且已確認的資料卷**，以及任何自訂 HTTPS、Origin、代理與資源設定。既有遠端部署不可使用回送 HTTP 預設設定。

接受更新前，請檢查健康狀態、登入、設定、圖片與新的匯出。確認可復原之前，請保留舊容器、映像及資料卷外備份。若資料庫結構已升級，回復舊版時必須將相容的升級前封存還原到獨立儲存空間；直接讓舊容器使用已遷移的資料卷不等於回復。

## Compose 替代方案

若要使用 Compose 管理，請從同一個經審查的儲存庫 revision，將根目錄的 [compose.yaml](../../compose.yaml) 與 [.env.example](../../.env.example) 下載到空目錄。兩份檔案都不參照 Dockerfile、原始碼目錄或其他 Compose 檔案。

```sh
cp .env.example .env
docker compose up --detach --wait
docker compose exec -T nexa-home /nexa-home healthcheck
```

複製後的預設設定明確啟用**隔離回送位址的 HTTP 例外**。在同一主機開啟 `http://127.0.0.1:8080/setup`，並僅在自己的本機終端讀取一次性設定權杖：

```sh
docker compose logs nexa-home
```

請勿公開啟動日誌。系統沒有預設管理員／密碼，遠端瀏覽器也無法使用主機的回送位址。遠端存取必須依下方說明設定 HTTPS 代理、精確的 HTTPS `NEXA_PUBLIC_ORIGIN` 及 `NEXA_ALLOW_HTTP_COOKIE=false`，並維持後端私有。不可將 HTTP 預設設定暴露至網際網路。

映像預設為 `ghcr.io/ame1973/nexa-home:latest`，會選取主機的 Linux 架構。`pull_policy: always` 會在 `up` 時拉取所選參照，不是背景自動更新器。若要控制升級，可在 `.env` 將 `NEXA_IMAGE` 設為經審查的發行版本參照，或 `image-digest.txt` 中完整且不可變的索引參照。Fork 可設定自己的 GHCR namespace；shell 環境變數會優先於 `.env`。

兩份 Compose 刻意使用相同的 `nexa-home` 專案名稱與 `nexa-home_nexa_data` 資料卷。切換既有安裝方式前，先備份並停止舊服務，再保留相同的專案／資料卷；不可讓兩個寫入者共用同一份資料。兩份檔案套用相同的非 root 使用者、健康檢查、資源上限與執行期保護。一般更新不可使用 `docker compose down --volumes`，本機 `.env` 設定也不可提交至 Git。

## 發行版本下載與驗證

[GitHub Releases](https://github.com/ame1973/nexa-home/releases) 提供 Linux amd64／arm64 執行檔封存、`SHA256SUMS` 與 `image-digest.txt`。各封存檔包含執行檔與授權原文。請從預定版本將四個資產下載到空目錄，將 `VERSION` 設為下載的發行版本並選擇架構，再驗證並解開：

```sh
VERSION=REPLACE_WITH_RELEASE_VERSION
ARCH=amd64
sha256sum --check SHA256SUMS
mkdir "nexa-home_${VERSION}_${ARCH}"
tar -xzf "nexa-home_${VERSION}_linux_${ARCH}.tar.gz" \
  -C "nexa-home_${VERSION}_${ARCH}"
"./nexa-home_${VERSION}_${ARCH}/nexa-home" version
```

AArch64 請使用 `ARCH=arm64`。校驗碼用來偵測損毀，並非獨立驗證發布者身分的簽章；請確認儲存庫與 HTTPS Origin。啟動執行檔前，請依[原生執行檔](#原生執行檔)設定私有資料目錄與傳輸選項。

若要搭配原始碼建置用的 Compose 使用已發布映像，請在已被 Git 忽略的 `deploy/.env` 將 `NEXA_IMAGE` 設為預定版本或 `image-digest.txt` 中的確切參照，再拉取並啟動，不要重新建置：

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml pull
docker compose --env-file deploy/.env -f deploy/compose.yaml \
  up --detach --no-build --pull always --wait
```

映像索引會選取主機的 Linux 架構。私人套件需要適當的登錄檔存取權；不可把憑證寫入 Compose、映像網址或公開日誌。

## Docker Compose

在儲存庫根目錄執行：

```sh
cp deploy/.env.example deploy/.env
```

編輯 `deploy/.env`。正式 HTTPS 部署應設定瀏覽器實際使用的 Origin，並保持停用非安全 Cookie：

```dotenv
NEXA_IMAGE=nexa-home:local
NEXA_HOST_BIND=127.0.0.1
NEXA_HOST_PORT=8080
NEXA_PUBLIC_ORIGIN=https://home.example.com
NEXA_TRUSTED_PROXY_CIDRS=
NEXA_ALLOW_HTTP_COOKIE=false
NEXA_LOG_LEVEL=info
```

將 `home.example.com` 換成自己的網域。代理信任清單留白是安全的：程式會使用直接連線端的位址，而非不可信的轉送用戶端位址。只有確定代理拓樸時，才設定範圍狹窄且正確的代理端 CIDR。

建置並啟動：

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml up --detach --build --wait
docker compose --env-file deploy/.env -f deploy/compose.yaml ps
docker compose --env-file deploy/.env -f deploy/compose.yaml exec -T nexa-home /nexa-home healthcheck
```

預設具名資料卷為 `nexa-home_nexa_data`。一般升級請維持相同的 Compose 專案名稱。不同的 `--project-name` 會刻意建立不同儲存空間；若意外看到首次設定畫面，應停止並檢查掛載，而不是覆寫或初始化舊安裝。

請在**本機**讀取一次性設定權杖：

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml logs nexa-home
```

初始化前的啟動日誌包含有效憑證。請勿貼到 issue 或公開終端錄影。於已設定的 HTTPS Origin 開啟 `/setup`，建立管理員後登入。系統沒有預設帳戶／密碼。權杖 30 分鐘後到期；重新啟動尚未初始化的服務會產生新權杖。

執行期採用 scratch 映像：UID／GID `10001:10001`、私有 `/data`、不含 shell／Node／編譯器／套件管理器、移除 capabilities、啟用 no-new-privileges，並使用唯讀根檔案系統。映像包含固定版本 Go 建置器的系統 CA 憑證集，讓可選的 HTTPS 服務檢查能驗證公開憑證；私人 CA 則須明確加入容器的信任設定。絕不可停用 TLS 驗證。`/tmp` 是 16 MiB 的 noexec／nosuid／nodev tmpfs。Compose 提供 512 MiB 記憶體上限、128 個 PID 上限、有大小限制的 JSON 日誌，以及 40 秒停止寬限，讓應用程式完成 30 秒的關機收尾。若修改部署資源，請在新限制下測試匯入與正常關機。

若 HTTPS 健康檢查端點由私人 CA 簽署，可使用經審查的本機 Compose 覆寫設定，將其**公開 CA 憑證**掛載在內建憑證旁；檔案必須存在，且可由容器使用者讀取。絕不可掛載 CA 私密金鑰，只信任預期的 CA：

```yaml
services:
  nexa-home:
    volumes:
      - type: bind
        source: ./my-service-ca.crt
        target: /etc/ssl/certs/private-service-ca.crt
        read_only: true
```

請勿加入 Docker socket、特權模式、主機網路或無關主機掛載。`docker compose exec ... sh` 不是維護介面；請改用 `healthcheck`、`doctor` 與備份介面。

## Docker 服務健康檢查

容器的 `/nexa-home healthcheck` 會檢查 Nexa Home 自己的 `/readyz`。服務健康檢查也從 Nexa Home 容器發出，因此 `localhost` 和 `127.0.0.1` 都指向該容器。如果瀏覽器能開啟區域網路連結，但「**管理 → 健康總覽**」顯示逾時，請檢查 Nexa Home 到目標服務的網路路徑。

同一台 Docker 主機上的不同 Compose 專案或 Portainer Stack 可以透過共用橋接網路連線。網路成員能互相存取對方的監聽連接埠，包括 Nexa 後端。請依信任範圍分開建立網路，並保留反向代理的專用網路。若 Nexa 已能連到目標，可略過此設定。

在 Docker 主機上建立一次內部橋接網路。使用 Portainer 時，可在「**Networks → Add network**」選擇 bridge 驅動程式並啟用內部網路模式。

```sh
docker network create --driver bridge --internal nexa-monitor
```

將下列設定合併至 Nexa Home 的 Stack，並保留各服務原有的網路。明確列出網路會取代預設的隱含連線，因此範例保留了 `default`。內部橋接網路本身沒有對外連線的預設路由。

```yaml
services:
  nexa-home:
    networks: [default, nexa-monitor]

networks:
  nexa-monitor:
    external: true
```

在目標 Stack 中，將 `app` 換成實際的服務名稱，並在共用網路上指定唯一的別名。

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

套用兩個 Stack 後，執行 `docker network inspect nexa-monitor` 確認網路成員。若要先用執行中的容器測試，可將下列指令中的容器名稱換成實際名稱。手動連線只屬於當前容器，請將網路設定寫入雙方的 Stack 檔案，讓重建後的容器也能加入。

```sh
docker network connect nexa-monitor nexa-home
docker network connect --alias photos-health nexa-monitor photos-app
```

以 `19000:9000` 的連接埠對應為例，瀏覽器連結可保留 `http://nas.example:19000/`。若應用程式在容器網路介面提供 `/health`，請將檢查網址設為 `http://photos-health:9000/health`。儲存後，在「**健康總覽**」確認最新檢查時間與 HTTP 狀態碼。DNS 查詢失敗時請檢查網路成員與別名，逾時則檢查監聽位址、容器內部連接埠和防火牆。請選擇能在五秒內對未登入的 GET 請求直接回傳 2xx 的路徑。若收到導向登入頁的 302 回應，該服務會顯示為無法使用。

## 可選的故障通知

使用包含此功能的建置時，在本機環境檔將 `NEXA_NOTIFICATION_WEBHOOK` 設為可信任接收端的完整 HTTPS 網址，再重新建立服務。根目錄與原始碼建置用的 Compose 都會傳入此變數；留白即停用通知。使用純 HTTP 必須設為 `NEXA_NOTIFICATION_ALLOW_HTTP=true`，且僅適用於隔離的可信網路；這與 HTTP Cookie 例外無關。獨立執行檔變更環境後須重新啟動。單靠設定無法替舊發行版本加入此功能。

若網址路徑或查詢字串含有權杖，請將整個網址視為憑證。`.env` 應保持私有且不可提交至 Git；Docker 管理員可檢視容器環境，展開後的 Compose 設定也可能洩露其值。Compose 環境檔中含有 `$` 的值應使用單引號。Webhook 不會寫入資料庫、公開 API 或可攜式備份。完整網址（包含路徑及查詢字串中的權杖）會傳送給指定接收端，也可能由接收端存取日誌或其反向代理記錄；請限制這些日誌的存取，並在診斷資料中遮蔽網址。若必須使用僅限標頭的驗證，請另用可信任轉接程式保存憑證：Nexa Home 不會加入驗證標頭。不可將網址放進日誌或截圖。

先為要監控的服務啟用健康檢查，再開啟「**管理 → 通知**」查看傳送狀態及經確認後傳送測試。接收端會取得受監控服務的名稱與 ID，包括隱藏服務。請使用可信任接收端並管制網路輸出；一般服務連結絕不會成為通知目的地。

使用包含通知防抖的建置時，可在環境中將 `NEXA_NOTIFICATION_FAILURE_THRESHOLD` 與 `NEXA_NOTIFICATION_RECOVERY_THRESHOLD` 設為 1 至 10 的整數，再重建容器或重新啟動執行檔。兩者預設均為 1，適用於所有受監控服務。連續失敗達到設定次數才確認故障；只有先確認故障，且連續成功達到設定次數後才確認復原。例如門檻為 2 時，首次觀察後至少還需一個檢查間隔；更大的門檻會增加間隔，也可能受排隊延遲。成功檢查會重設待確認的失敗次數，失敗檢查會重設待確認的復原次數。監控重新啟動、組態取代或狀態過期的間隔會重設待確認次數。確認狀態只保存在記憶體中；重啟後，持續故障在再次確認時可能再發出通知。首頁與健康歷史仍顯示個別檢查。管理員看到的通知確認狀態不代表通知已送達。門檻屬於環境設定，不包含在可攜式備份中。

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

事件為 `down`、`recovered` 或 `test`；測試事件的服務、原因與 HTTP 狀態欄位均為 null。原因限定為 `http`、`timeout`、`dns`、`tls` 或 `network`；HTTP 狀態可以是 null，復原事件沒有原因。不會傳送健康檢查網址、回應內容、瀏覽器 Cookie、Authorization 或 Referer。接收端必須接受此 JSON 格式；若服務需要其他格式，須另行使用可信任的轉接程式。

通知僅盡力傳送，不是保證送達的警報系統：單一工作程序每秒最多傳送一筆，五秒逾時，不跟隨重新導向、不使用代理、不重試，並驗證 TLS 憑證。記憶體佇列最多容納 128 筆等待事件，另有一筆可傳送中；滿載時會捨棄並計數。重新啟動會失去佇列事件及傳送狀態；組態變更後，已排入的事件仍可能送出。最新結果可能來自任何事件，不一定是測試；2xx 只表示接收端成功回應，不保證後續通知送達。測試請求每 30 秒最多一次。重要警報應另行監控接收端。

## 隔離 HTTP 例外

回送位址測試可將本機環境檔改為：

```dotenv
NEXA_HOST_BIND=127.0.0.1
NEXA_HOST_PORT=8080
NEXA_PUBLIC_ORIGIN=http://127.0.0.1:8080
NEXA_TRUSTED_PROXY_CIDRS=
NEXA_ALLOW_HTTP_COOKIE=true
```

使用相同的 `up` 命令重建服務，並開啟 `http://127.0.0.1:8080`。其他機器上的瀏覽器無法連到 NAS 的回送位址。若刻意部署在隔離 LAN，請綁定 NAS 實際的 LAN 位址，並設定相符的 `http://NAS-LAN-IP:port` Origin，同時將連接埠限制於該可信任 LAN。**請勿將此 HTTP 例外暴露至網際網路。** 遇到憑證錯誤時，應修正憑證或可信任 CA，而非降低 TLS 檢查。

## HTTPS 與代理信任

[NGINX 站台範例](../../deploy/nginx.conf.example) 應放在既有的 `http {}` 區塊中。請提供自己的憑證／私密金鑰、替換主機名稱，並視需要調整回送後端連接埠。TLS 在代理端終止；Nexa Home 本身在後方提供 HTTP。

範例會：

- 保留所有路徑與原始主機，包括非預設連接埠。
- 在單一邊界代理處取代傳入的轉送用戶端歷程。
- 允許 16 MiB 備份主體、停用共用快取，並避免代理將請求主體／回應暫存至磁碟。
- 允許五分鐘的匯入回應時間，但不取代應用程式本身的限制。
- 保留應用程式 CSP 與其他安全標頭，並加入只作用於該主機的 HSTS。只有確定會持續使用 HTTPS 的主機名稱才應啟用 HSTS；範例不使用 preload，也不涵蓋無關子網域。

請在既有代理／NAS 服務設定 HTTP 至 HTTPS 重新導向及憑證更新。應發布在 `/`，而非 `/nexa/`。請勿在代理加入獨立 SPA fallback、靜態 `/assets/` 別名、共用 API 快取、寬鬆 CORS 標頭，或允許 `unsafe-inline` 指令碼的 CSP。

`NEXA_PUBLIC_ORIGIN` 必須是精確的瀏覽器 Origin。轉送的主機／通訊協定標頭不會重新定義它。主機反向代理經 Docker 發布的連接埠連線時，應用程式可能看到 Docker bridge gateway，而非 `127.0.0.1`。若需要準確轉送用戶端位址，請先確認實際代理端，再信任該精確位址或專用網段。請勿信任所有位址或無關容器。信任清單留白比猜測安全。

## 安裝至裝置

使用包含安裝功能的建置時，請開啟已設定的 HTTPS Origin，並選擇頁面底部的「**安裝應用程式**」。若瀏覽器未提供安裝提示，請使用其安裝或加入主畫面的選單。iPhone／iPad 可在 Safari 開啟頁面，選擇分享 → 加入主畫面。瀏覽器支援與選單名稱可能不同；回送位址的開發環境也可能支援安裝。安裝捷徑不包含 service worker 或離線快取，也不會繞過登入。較舊的發行版本可能不包含此功能。

## 儲存與綁定掛載

具名資料卷會繼承映像的 `10001:10001` 擁有權與 `0700` 目錄權限。應用程式以 `0600` 建立資料庫／鎖定檔，並拒絕不安全的既有路徑，不會默默執行 chmod／chown。

若 NAS 工具要求綁定掛載，請先建立新的專用目錄，由 UID／GID `10001:10001` 擁有，權限為 `0700`。請勿遞迴變更既有共用 NAS 目錄的擁有權。可使用以下覆寫設定：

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

目錄不存在時應失敗，而不是自動建立由 root 擁有、權限為 `0755` 的路徑。先備份並停止服務，再保護既有資料庫／圖示檔案。不要用符號連結作為資料目錄捷徑。同一 `/data` 不可同時由兩個應用程式，或執行中的應用程式與離線 doctor 開啟。

## 原生執行檔

使用專用的非 root 使用者執行，並由該使用者擁有私有的絕對資料路徑。執行檔內嵌 SPA，只使用一條 SQLite 連線，不需要 Node 服務或獨立靜態網頁伺服器。從原始碼建置請見[開發指南](development.md#從原始碼建置)。

### 在本機執行

以下為隔離的回送位址安裝方式，範例使用從原始碼建置、位於儲存庫根目錄的執行檔。若使用發行版封存檔，請將 `./bin/nexa-home` 換成解壓後的執行檔路徑：

```sh
NEXA_LISTEN=127.0.0.1:8080 \
NEXA_DATA_DIR="$PWD/data" \
NEXA_PUBLIC_ORIGIN=http://127.0.0.1:8080 \
NEXA_ALLOW_HTTP_COOKIE=true \
./bin/nexa-home
```

開啟 `http://127.0.0.1:8080/setup`。啟動日誌包含有效期為 30 分鐘的一次性設定權杖。將它貼入遮蔽顯示的設定欄位，選擇使用者名稱，並建立 12–128 個字元的專用密碼。設定流程不會建立預設帳戶或密碼。初始化後即可登入管理服務。

HTTP 工作階段 Cookie 僅是隔離可信任 LAN 或回送測試的明確例外。請勿將此設定暴露至網際網路。遠端存取應在反向代理使用 HTTPS，設定精確的公開 Origin，並維持 `NEXA_ALLOW_HTTP_COOKIE=false`。Nexa Home 本身在代理後方以 HTTP 接聽。

設定權杖只會輸出至本機啟動日誌，即使日誌層級設為 `error` 亦然。請將啟動日誌視為敏感資料。任何 HTTP 端點都不會回傳此權杖。重新啟動尚未初始化的執行個體會產生新權杖；已初始化的執行個體不會產生設定權杖。以 SIGTERM 或 Ctrl+C 停止程序。程式會先完成進行中的 HTTP 工作、關閉待處理的匯入與儲存資源，再釋放資料目錄的獨占權。

### 設定

| 變數                                   | 預設值         | 說明                                                                         |
| -------------------------------------- | -------------- | ---------------------------------------------------------------------------- |
| `NEXA_LISTEN`                          | `0.0.0.0:8080` | HTTP 接聽位址，必須包含 1 至 65535 的連接埠                                  |
| `NEXA_DATA_DIR`                        | `/data`        | 私有、持久性本機儲存空間的絕對路徑                                           |
| `NEXA_PUBLIC_ORIGIN`                   | 未設定         | 精確的瀏覽器 Origin，例如 `https://home.example.com`；設定可信任代理時為必填 |
| `NEXA_TRUSTED_PROXY_CIDRS`             | 空白           | 以逗號分隔的代理端網段；僅信任實際的反向代理                                 |
| `NEXA_ALLOW_HTTP_COOKIE`               | `false`        | 僅供明確隔離的 HTTP 使用情境允許非安全 Cookie                                |
| `NEXA_NOTIFICATION_WEBHOOK`            | 空白           | 可選的可信任 HTTPS Webhook；網址可能包含機密                                 |
| `NEXA_NOTIFICATION_ALLOW_HTTP`         | `false`        | 僅在隔離的可信任網路允許 HTTP Webhook                                        |
| `NEXA_HEALTH_CONCURRENCY`              | `16`           | 同時執行的排程健康檢查數（1–64）；手動測試另外最多同時執行四個。偵錯日誌會記錄排隊與檢查耗時。 |
| `NEXA_LAN_CIDRS` | — | 已登入使用者自動選擇 LAN 的網段，以逗號分隔 |
| `NEXA_NOTIFICATION_NTFY` | — | 信任的 ntfy 主題網址 |
| `NEXA_NOTIFICATION_DISCORD` | — | Discord Webhook 網址 |
| `NEXA_BACKUP_SCHEDULE` | — | 可攜式備份週期 |
| `NEXA_BACKUP_KEEP` | `7` | 每種週期保留的份數（1–100） |
| `NEXA_BACKUP_DIR` | `/data/backups` | 容器內的絕對路徑 |
| `NEXA_NOTIFICATION_FAILURE_THRESHOLD`  | `1`            | 確認故障所需的連續失敗次數，範圍為 1 至 10                                   |
| `NEXA_NOTIFICATION_RECOVERY_THRESHOLD` | `1`            | 確認復原所需的連續成功次數，範圍為 1 至 10                                   |
| `NEXA_LOG_LEVEL`                       | `info`         | `debug`、`info`、`warn` 或 `error`                                           |
| `TZ`                                   | 主機設定       | 不影響日誌時間戳記；日誌一律使用 UTC                                         |

定期備份預設關閉。將 `NEXA_BACKUP_SCHEDULE` 設為 `daily`（每天）、`weekly`（週一）或 `monthly`（每月首日）。服務在啟動時及每十分鐘檢查一次，初始化後每個 UTC 週期只建立一份目前的快照。發布前會依匯入規則驗證包含圖片的匯出，並回讀比對檔案內容。請使用支援硬連結的可寫磁碟區和獨立的私人目錄（0700）。檔案未加密，`nexa-auto-<period>-YYYYMMDD.json` 名稱僅供本實例使用。請另存異機副本和停機封存以便完整還原。管理端備份頁顯示排程與狀態。連續失敗僅首次觸發 `backup_failed`。

所有設定的接收端都會收到事件，包括測試和隱藏服務。請使用私人 ntfy 主題並保護 Webhook 網址。任何通道失敗時整體狀態顯示失敗。自動選擇連結使用信任代理處理後的用戶端 IP，未符合網段時選 WAN，缺少備用網址時使用主要網址。

公開 Origin 不可包含應用程式路徑或查詢字串。代理部署必須將應用程式發布在 Origin 根路徑。轉送的主機／通訊協定標頭不會改變應用程式信任的 Origin。只有經設定的可信任代理鏈尾段，才可提供轉送的用戶端 IP；信任所有位址的設定會被拒絕。程式不提供寬鬆的 CORS 設定。

### 資料擁有權

執行程序的使用者必須擁有資料目錄。請採用私有權限：目錄為 `0700`，資料庫與鎖定檔為 `0600`。既有路徑若允許群組／其他使用者存取、資料路徑是符號連結，或鎖定檔具有多重硬連結，程式會拒絕使用，而不是默默變更權限。

目錄包含 `nexa.db` 與使用期間的 SQLite WAL／共用記憶體檔案、儲存經驗證且以內容定址圖片的 `assets/`，以及用於獨占程序擁有權的 `.nexa.lock`。同一資料目錄只允許一個應用程式或離線維護命令擁有。請勿刪除鎖定檔來繞過擁有權錯誤；程序離開時會自動釋放鎖定。請使用本機檔案系統，不要使用即時同步的 SQLite 檔案，或多寫入者共用的 NAS 掛載。

### 健康檢查與維護

```sh
NEXA_LISTEN=127.0.0.1:8080 ./bin/nexa-home healthcheck
```

`/healthz` 回報程序是否存活；`/readyz` 檢查資料庫是否就緒。兩者都不會洩露組態或設定憑證。`healthcheck` 使用已設定的本機接聽位址、三秒逾時，不使用環境代理，也不跟隨重新導向；它不會探測已儲存的服務網址。

檢查資料目錄前，請先停止伺服器：

```sh
NEXA_DATA_DIR="$PWD/data" ./bin/nexa-home doctor
```

`doctor` 會檢查已知結構版本、SQLite 完整性、外鍵、儲存圖示及背景的雜湊／中繼資料與影像有效性。它不會建立管理員、初始化不存在的資料庫，或清理孤立檔案。

## 驗證與疑難排解

### 常見問題

- **重啟後出現首次設定：** 檢查精確的專案／資料卷／資料路徑。保留舊資料卷，並在誤初始化新執行個體前先停止。
- **擁有權錯誤：** 對已停止、專用的資料目錄使用預期 UID 與私有權限。請勿以 `chmod 777` 或刪除 `.nexa.lock` 作為替代方案。
- **登入無法維持：** 檢查 HTTPS、Origin 與 Cookie 政策。不要在公開端點開啟非安全 Cookie。
- **變更操作回傳 403：** 檢查精確外部 Origin、根路徑代理、有效工作階段／CSRF 與用戶端時鐘。請勿停用 Origin 檢查。
- **不健康／未知結構版本：** 在本機檢查受限日誌、停止服務，再執行離線 doctor。請勿重設或覆寫資料庫。
- **Trivy 以非零狀態結束：** 保留本次 JSON 報告並評估實際發現；若已產生報告，掃描失敗時也會輸出其內容。舊版特定版本的 OpenPGP 例外已移除，目前政策不含弱點例外。詳見[安全說明](../../SECURITY.zh-Hant.md)；請勿僅為通過閘門而抑制發現。

### 驗證容器

```sh
# Build only the host's native architecture for the publication-format tests.
docker buildx build --load --output type=docker,oci-mediatypes=true \
  --provenance=false --file deploy/Dockerfile --tag nexa-home:local .
NEXA_TEST_IMAGE=nexa-home:local npm run test:container
NEXA_TEST_IMAGE=nexa-home:local npm run scan:image
```

容器測試需要 [package.json](../../package.json) 指定的 Node.js 版本、鎖定的 npm 相依套件、Docker／Compose、tar 與 OpenSSL。測試只建立隔離且名稱唯一的本機專案，在記憶體內使用啟動憑證，並移除自己的資源；涵蓋真實設定／登入、圖示／目錄、可攜式還原、替換容器、停機封存後復原至全新儲存空間、權限、健康檢查、工作階段與離線 doctor。HTTPS 驗證使用私人測試 CA，不會停用 TLS 驗證。第二個測試使用固定版本的官方 registry／Buildx 映像，在 daemon 的回送網路中，驗證實際映像儲存／載入／推送、OCI 發行註記及 `latest` 精確更新。它只會寫入暫存的本機登錄檔，不需要登錄檔憑證，也不會將 daemon socket 掛載給輔助容器。

若要建立本機雙架構索引，但不發布映像：

```sh
docker buildx build --platform linux/amd64,linux/arm64 --load \
  --output type=docker,oci-mediatypes=true --provenance=false \
  --file deploy/Dockerfile --tag nexa-home:local .
```

發布格式的往返驗證，需要 Docker 的 containerd 映像儲存來保留 OCI media type；CI 會自動啟用。傳統儲存方式仍可用於一般的單平台執行期建置，但不適用於此 OCI 發布格式閘門。多平台 `--load` 同樣需要 containerd 儲存。只有交叉編譯不等於執行期驗收：請在支援 ARM64 的引擎執行 `NEXA_TEST_IMAGE=nexa-home:local NEXA_TEST_PLATFORM=linux/arm64 npm run test:container`。可選的 `NEXA_TEST_QEMU=/absolute/path/to/qemu-aarch64` 測試設定，會以唯讀方式掛載使用者模式直譯器，並將它加到測試進入點／健康檢查之前；不會啟用特權模式或註冊主機 binfmt。直譯器不會隨映像提供。CI 定義原生 amd64 與 arm64 工作，但存在工作流程檔案不代表已在託管環境實際執行。

變更資料路徑、映像或結構版本前，請先閱讀[備份、升級與復原](backup-and-recovery.md)。不要將全域 Docker prune 當成應用程式維護步驟。
