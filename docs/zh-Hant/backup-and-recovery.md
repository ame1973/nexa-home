# 備份、升級與復原

[English](../backup-and-recovery.md) | **繁體中文** | [简体中文](../zh-Hans/backup-and-recovery.md) | [日本語](../ja/backup-and-recovery.md)

[匯出設定](#可攜式匯出與還原) · [完整封存](#停機後建立完整-docker-封存檔) · [復原 Docker run](#復原-docker-run-安裝) · [復原 Compose](#復原-compose-安裝) · [升級](#升級流程) · [回復舊版](#回復舊版) · [遺失密碼](#登入憑證遺失與資安事件復原)

請在應用程式資料目錄外保留一份加密副本，並在 NAS 以外另存一份。依資料需求設定保留期限，定期在獨立儲存空間測試復原。

## 兩種不同的備份

| 類型                   | 包含內容                                                           | 登入憑證與工作階段                                 | 適用情境                               |
| ---------------------- | ------------------------------------------------------------------ | -------------------------------------------------- | -------------------------------------- |
| 包含圖片的可攜式 JSON  | 服務、分類、標籤、外觀、經驗證的圖示與共用背景                     | 不包含；保留目的端管理員／工作階段／稽核／速率限制 | 組態復原，以及遷移至新管理員           |
| 停機後的完整資料封存檔 | SQLite 資料庫、任何 WAL／共用記憶體檔案、圖示資源與鎖定 inode 內容 | 包含密碼／工作階段摘要、稽核與速率限制狀態         | 使用相容軟體與擁有權，精確復原整個安裝 |

兩種備份都不包含 Compose 環境、反向代理設定或 TLS 私密金鑰。請另行保護這些資料，並記錄經審查的映像／原始碼版本。備份含有私人網址與名稱，不應附加到公開 issue。應用程式不會替匯出檔或封存檔加密。

## 可攜式匯出與還原

1. 登入並開啟「管理 → 備份」（Manage → Backup）。
2. 保持啟用「包含圖示與站台背景圖片」（Include icons and site background）後匯出。只有中繼資料的匯出，若仍參照被省略的圖示或背景，便不可還原。
3. 保護下載的 UTF-8 JSON，並複製至應用程式／NAS 儲存空間以外。

### 驗證與還原

> [!WARNING]
> 請只還原可信任的備份。版本 3 或 4 還原成功後，伺服器會排程執行已啟用的健康檢查，包含隱藏服務。確認前請審查目標與[網路存取權](../../SECURITY.zh-Hant.md#內容與網路邊界)。單純驗證不會連線至這些目標。

1. 測試復原時，以獨立儲存空間建立新執行個體，完成受保護的新管理員設定並登入。
2. 選擇 JSON 並驗證。使用包含擴充預覽的建置時，請檢查數量、驗證時及還原後的存取模式，以及所有已啟用的健康檢查目標（包含隱藏服務）。檢查設定變更警告，確認取代後提交一次。
3. 驗證服務連結、我的最愛／順序、分類／標籤、外觀、可見性／私人模式與圖示顯示。卡片預設開啟主要連結；已登入的管理員可在瀏覽器選擇 LAN／WAN 模式，缺少備用連結時使用主要連結。匯出連結不會啟用自動偵測網路。

驗證／預覽不會取代資料，也不會連線至備份中的健康檢查目標。目前存取模式是驗證時的快照，提交前可能變更；還原後的模式來自已驗證的備份。目標清單僅供管理員查看，可能包含私人位址，請勿分享。權杖綁定工作階段，有效期五分鐘，而且提交嘗試即會消耗權杖，即使提交失敗也一樣。重試前請重新驗證。成功還原會保留經驗證、全域唯一的 UUIDv4 ID 與排序位置，更新時間戳記／修訂版本，並保留目的端管理員、工作階段、稽核與速率限制。既有設定草稿之後可能衝突，必須明確重新載入。

還原外觀可能改變公開／私人模式與可見性。對訪客開放前，請檢查警告並驗證實際暴露內容。私人模式不等於備份加密。

### 匯出提醒與容量限制

使用包含備份提醒的建置時，「**管理 → 總覽**」與「**備份**」會顯示此瀏覽器上次開始下載含圖片組態匯出的時間；滿 30 天後會建議重新匯出。不含圖片的匯出不會更新提醒。瀏覽器只在本機儲存時間戳記，不儲存備份內容；其他瀏覽器或裝置各自獨立。清除瀏覽器資料會移除紀錄；儲存空間不可用、數值損壞或時間在未來時，提醒會顯示未知。此提醒無法驗證下載完成、檔案可還原、已加密或已有異地副本，也不涵蓋停機後的完整資料封存。請自行安排並測試備份。

使用包含可攜式容量提示的建置時，「**管理 → 備份**」會顯示完整匯出的目前編碼大小與剩餘空間，包含所有已儲存圖示與共用背景。使用量達 90% 時會顯示警告。這是快照，不會保留空間，也不代表備份檔案已通過驗證；另一個工作階段可能在下次寫入前變更資料。交易內的上限檢查仍是最終依據。

| 項目 | 上限 |
| --- | --- |
| 完整匯出 | 16 MiB，包含圖示與背景展開為 base64 後的大小 |
| 服務、分類、標籤 | 各 5,000 筆 |
| 圖示 | 共 1,024 個，每個 1 MiB |
| 共用背景 | 4 MiB，每邊 4,096 像素，總計 8,847,360 像素 |
| 排序位置 | 0 至 2,147,483,647 |

寫入時會在交易內檢查容量。超限會回傳 `409 LIMIT_EXCEEDED` 並取消整筆變更。若缺少圖片、內容不安全或版本不受支援，請從可信任的來源取得有效副本。重新序列化損壞的 JSON 可能會隱藏重複的鍵。

### 備份版本與外觀

新的匯出使用備份版本 4，包含健康檢查設定、共用色盤／版面／背景、自訂色彩定義與進階 CSS；僅屬於瀏覽器的偏好、個人背景圖片、主題庫項目、健康檢查結果及通知暫停狀態仍不包含在內。還原會清除暫停；停機完整封存則包含暫停狀態。版本 1–3 仍可匯入；版本 1 與 2 不含健康檢查，版本 1 缺少風格擴充時，也會使用未來玻璃且不套用 CSS。較舊風格會保留原本對應的版面。匯入的 CSS 必須當作可信任外觀內容審查：即使 CSP 仍阻擋外部資源與行內／eval 指令碼，它仍可能隱藏控制項或改變無障礙體驗。`/?appearance=safe` 可停用自訂樣式與背景圖片，但不繞過登入或變更已儲存資料，詳見[主題與復原](themes.md)。不可只修改版本標記，就將版本 4 備份交給舊應用程式。

## 停機後建立完整 Docker 封存檔

**請勿只複製使用中的 `nexa.db`，或漏掉使用中的 WAL 檔案。** 程式執行時使用可攜式匯出；否則先停止應用程式，再複製完整資料目錄。請勿刪除鎖定檔：停止程序會釋放核心鎖，而不移除 inode。

若使用 `docker run` 快速開始，請使用具名容器 `nexa-home`。若自行選擇其他名稱，請替換為該確切容器名稱。範例需要 POSIX shell 與 `sha256sum`；若系統未提供，請安裝 GNU coreutils：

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

40 秒停止等待時間讓精簡快速開始的容器也有時間完成請求。重啟為非同步操作；恢復使用前請檢查是否就緒。備份會記錄容器不可變的本機映像 ID。請另行保存相符的登錄檔 digest 或映像封存：僅有 ID 無法取回已遺失的映像，而 `latest` 可能變動。若使用 Compose 管理，請改用標準專案與本機環境檔，並從原始碼工作目錄的根目錄執行。`c` 只是便利的 shell 函式，不是應用程式命令：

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

封存串流保留數字形式的擁有權與私有權限，不會將憑證資料解壓縮至公開主機目錄。目錄維持 `0700`、檔案維持 `0600`；主機外的副本應加密，並盡可能另存校驗碼。校驗碼可偵測損壞，但無法抵擋能同時替換兩個檔案的攻擊者，因此不等於真實性保護。

任何命令失敗都會中止此流程；來源服務可能刻意保持停止。請檢查錯誤，再決定何時重啟。請勿在同一資料目錄初始化另一個服務，也不要使用全域 prune 排解問題。

原生執行時，請先正常停止程序，再由目錄擁有者封存**整個**私有資料目錄，保留數字擁有權與權限。若要在原生與 Docker 擁有權之間遷移，優先使用可攜式 JSON。完整封存檔會保留原始 UID；請勿以允許所有人寫入來解決不相符問題。

## 將封存檔復原至獨立儲存空間

不要在唯一的正式環境副本上實驗。保留來源資料卷與封存檔，不要變更。使用備份所記錄、精確相容的映像／原始碼版本；較舊執行檔遇到未知的新版結構會拒絕啟動，而不是降級它。

### 復原 Docker run 安裝

將 `backup_dir` 設為依照上述 Docker run 步驟建立的備份絕對路徑。驗證兩個校驗碼並使用記錄的本機映像 ID，不使用可能已更新的 `latest` 標籤。若該映像已遺失，請先從另行保存的登錄檔 digest 或映像封存復原，並確認 ID 相符。建立全新且名稱唯一的復原資料卷與已停止的離線 doctor 容器，並只還原至該新資料卷：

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

Doctor 成功後，建立專用 bridge 網路，並在未使用的回送位址連接埠啟動隔離的復原執行個體。不要連接無關容器；Docker／主機管理員與已連接的容器可直接存取後端。還原資料中的已啟用健康檢查會恢復，並可能連線至其設定目標；封存中的通知暫停可能已到期而提早觸發檢查及通知。啟動前請審查備份並限制網路存取：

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

在同一主機開啟 `http://127.0.0.1:18081`，使用**封存檔中的**管理員憑證登入。驗證服務目錄、設定、圖片、新的匯出及正常變更操作。完整封存檔會保留初始化，不應產生新設定權杖。切換至復原資料前，先停止復原及正式執行個體，恢復正式 HTTPS／Origin／Cookie 設定，並保留舊資料卷。不可讓兩個寫入者共用相同資料。確認獨立備份與新安裝前，請保留復原資料卷與容器；清理是另一項需要明確決定的操作。

### 復原 Compose 安裝

1. 在可信任備份所在目錄驗證校驗碼：

   ```sh
   cd /absolute/private/backup-directory
   sha256sum -c data.tar.sha256
   ```

2. 回到原始碼工作目錄。將環境檔複製為已被 Git 忽略的 `deploy/.env.recovery`，並修改為隔離復原設定：回送位址綁定、未使用的連接埠（例如 `18081`）、精確的 `http://127.0.0.1:18081` Origin、無可信任代理，以及明確的本機 HTTP Cookie 例外。不要對網際網路開放。選擇相容且已在本機建置的映像。

3. 選擇從未使用過的新專案名稱，並確認沒有同名專案的容器或資料卷。所有復原命令都應使用該名稱：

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

4. 只還原至這個全新、已停止的容器／資料卷。將 `backup_dir` 設為已驗證的私有備份絕對路徑：

   ```sh
   docker cp --archive - "${target}:/data" < "$backup_dir/data.tar"
   r run --rm --no-deps nexa-home doctor
   r up --detach --no-build --pull never --wait
   ```

5. 開啟隔離的復原 Origin，使用**封存檔中的**管理員憑證登入。完整封存檔會保留初始化與工作階段，不應產生新設定權杖。請驗證所有圖示、服務目錄／順序／可見性／設定、新的可攜式匯出及正常變更操作。Doctor 會檢查已知結構版本、SQLite 完整性、外鍵與儲存圖示位元組；不會重設登入憑證，也不會清理孤立檔案。

6. 切換為正式環境前，先停止復原與正式執行個體，恢復正式 HTTPS／Origin／Cookie 設定。可再次完整複製已停止的資料至新的正式資料卷，或明確將正式掛載切換到已驗證的復原資料卷。保留舊資料卷。請勿讓暫存與正式應用程式同時使用相同資料。將選定的掛載／專案對應保存在受保護的部署設定。

切換掛載的覆寫設定可將已驗證的復原資料卷標示為 **external**，使正式 Compose 不擁有或刪除它：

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

本機覆寫檔應放在已被 Git 忽略的 `.local/`，後續 Compose 命令必須一致包含它。正式環境使用此外部資料卷期間，必須保留復原專案與資料卷。保留期間不要對任何一個專案執行 `down --volumes`。獨立備份與新正式執行個體驗證完成後，清理也必須由維運者針對精確已知資源另行明確決定，不可使用查詢結果進行批次刪除。

## 升級流程

1. 閱讀版本說明及支援架構／結構變更，固定使用經審查的原始碼修訂或已驗證映像，不要使用未審查的浮動映像。
2. 匯出包含圖示的完整可攜式 JSON，建立停機後的完整封存檔，並記錄精確的舊映像／原始碼與部署設定。
3. 在本機建置目標版本，或取得另行驗證的發行產物。保留資料卷、專案名稱、Origin、代理信任與私有擁有權。
4. 使用保留的資料卷啟動一個目標執行個體。啟動時會以資料鎖序列化遷移、檢查已知結構，並在向前遷移前建立安全快照。此類資料卷內快照不能取代卷外備份及其相符圖示資源。
5. 檢查就緒狀態、版本、受限日誌、登入、公開／私人行為、圖示與新匯出。確認正常停止／啟動可保留資料與預期工作階段。
6. 新版本驗收前保留舊備份／映像。不要只因健康檢查成功就丟棄復原依據。

### 回復舊版

回復舊版時，先停止目標版本。較舊執行檔只能搭配它支援的結構版本。若結構已升級，請以相容的舊映像，將**升級前的完整備份**復原至獨立儲存空間、驗證後，再於兩個執行個體皆停止時切換掛載。請勿強制變更 `user_version`、修改初始遷移，或只覆寫資料庫而留下不相符的圖示資源。

### 資料庫遷移與快照

既有資料庫從結構版本 1–7 升至 8 時，啟動程序會先建立私有快照並同步寫入磁碟。檔名包含起始與目標版本，較早建置會使用各自的目標版本。

| 起始版本 | 第一個遷移步驟 | 此建置的快照 |
| --- | --- | --- |
| 1 | `002_themes.sql` 新增主題欄位 | `nexa.pre-migration-v1-to-v8.db` |
| 2 | `003_service_health.sql` 新增監控 | `nexa.pre-migration-v2-to-v8.db` |
| 3 | `004_appearance.sql` 新增版面與背景 | `nexa.pre-migration-v3-to-v8.db` |
| 4 | `005_health_history.sql` 新增健康事件 | `nexa.pre-migration-v4-to-v8.db` |
| 5 | `006_service_order.sql` 新增全域服務排序索引 | `nexa.pre-migration-v5-to-v8.db` |
| 6 | `007_notification_maintenance.sql` 新增通知暫停，整合穩定版與開發版的結構版本 6 | `nexa.pre-migration-v6-to-v8.db` |
| 7 | `008_health_metrics.sql` 新增每小時彙總的健康檢查記錄 | `nexa.pre-migration-v7-to-v8.db` |

- **儲存與保護**。快照含有已提交的 WAL 資料及敏感的驗證狀態。回復舊版需要相符圖示，請在資料卷外保留升級前的完整封存。
- **啟動受阻**。若遷移尚未完成且快照已存在，啟動會中止。請停止服務、查明原因，將該快照移至私有備份空間，解決問題後再重試。請保留唯一的復原副本。
- **其他情況**。全新安裝與遷移成功後的重啟會略過快照。`doctor` 以唯讀方式開啟支援的結構。啟動程序會在變更 journal 前拒絕無效或過新的結構版本。

## 登入憑證遺失與資安事件復原

系統沒有預設密碼、電子郵件重設或未經驗證的重設端點。管理員密碼遺失時，請保留舊安裝，建立新的私有資料目錄／資料卷、完成受保護設定，再匯入最新的**可攜式**備份。此流程刻意使用新管理員來復原組態。停機完整封存檔則會還原舊帳戶／密碼摘要；複製它不會重設未知密碼。沒有可用的可攜式備份時，不提供支援的自動登入憑證重設流程；請保留資料並尋求可信任維護者的離線協助，不要刪除資料表或資料。

若懷疑遭入侵，請隔離存取、保留停機後的鑑識副本與受保護日誌，再使用乾淨主機／映像及可信任備份。變更管理員密碼以撤銷所有工作階段，並在重新開放前檢查服務網址、可見性、圖示與代理設定。基礎設施副本可能還原舊工作階段摘要，因此事件復原後變更密碼很重要。若私人網址暴露了其他 NAS／服務憑證，也應在 Nexa Home 之外輪替這些憑證。

損壞或不安全的目錄應拒絕通過檢查。請保護封存檔與日誌，只在離線時執行 doctor，並將已知正常的副本復原至新儲存空間。不要以 `chmod 777` 掩蓋損壞、停用檔案鎖、修改結構版本、略過 TLS 驗證，或刪除唯一備份。
