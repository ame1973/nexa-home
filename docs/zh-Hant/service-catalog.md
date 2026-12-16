# 自架服務目錄

[English](../service-catalog.md) | **繁體中文**

新增服務表單提供可搜尋的 701 款自架應用程式目錄，每筆包含服務名稱、專案網站、來源提供的軟體授權資訊、本機標誌，以及服務功能的本地化描述。開源授權標籤會優先排列；商業、專有及未確認的項目仍可搜尋。授權標籤來自目錄 metadata，並非獨立法律審查。

選擇項目會自動填入服務名稱、本地化描述與內建標誌。**主要網址不會自動填入公開專案網站**，請自行輸入你實際部署的服務網址。搜尋及選取均在本機進行，套用後仍可編輯所有欄位。

目前每個服務都包含 12 種介面語言的描述。部分譯文標記為 `machine-translated`，記錄其機器翻譯來源並方便後續校訂；沒有此標記不代表可確認翻譯方式或已由人工審校。每項描述都可在服務資料夾中修改。

## 資料夾結構與維護

每個服務各自使用 `apps/web/service-catalog/<service-id>/` 下的來源資料夾：

- `metadata.json` — `id`（須與資料夾名稱一致）、`name`、`website`、`license`、`licenseKind`、`descriptionKey`、`logo` 及 `deprecated` 等欄位；另可用 `descriptionSource`、`descriptionSourceUrl` 與 `descriptionCheckedOn` 記錄英文描述的查閱來源及日期。
- `logo.png` 或 `logo.svg` — 本機標誌來源。PNG 不得超過 512 × 512；SVG 必須通過僅保留靜態本機內容的安全檢查。建置掃描器只會將標誌複製至 `apps/web/public/service-catalog/<service-id>/` 供同源載入，不會公開 metadata 與翻譯檔。
- `locales/<locale>.json` — 每種支援語言各一個 `{ "description": "..." }` 檔案，也可加入 `"translation": "machine-translated"` 記錄譯文來源。目錄建置器要求 12 種語言檔案齊全。

新增服務時，建立服務資料夾、metadata、標誌及全部 12 種語言檔案。修改指定服務時，只需編輯該服務資料夾。若上游服務已停止維護，可將 `deprecated` 設為 `true`，讓它不再出現在新增服務選單，但既有設定與備份仍可顯示原標誌。

執行 `npm run catalog:build` 可驗證所有資料夾並重新產生瀏覽器與 API 索引。網頁建置、型別檢查及測試流程都會在打包前自動掃描。請勿直接編輯 `apps/web/src/lib/service-catalog.json`、`apps/web/src/lib/catalog-logos.json` 或 `api/service_catalog_icons.json`；三者均由服務資料夾產生。

軟體授權資訊不一定涵蓋標誌或商標。此處標誌僅用來辨識相容服務，不代表任何專案背書；若要在本應用程式以外重新散布，請先確認適用的標誌使用權限。
