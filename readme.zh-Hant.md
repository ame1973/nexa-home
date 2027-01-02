<div align="center">

<img src="site/images/nexa-home-logo.svg" alt="" width="128" height="128">

# Nexa Home

**為 NAS、家用伺服器與常用連結打造的自架首頁。**<br>
從手機或電腦搜尋服務、查看狀態、開啟收藏。單一 Go 執行檔內嵌網頁介面，資料儲存在本機 SQLite。

[![Release](https://github.com/ame1973/nexa-home/actions/workflows/release.yaml/badge.svg?branch=master)](https://github.com/ame1973/nexa-home/actions/workflows/release.yaml)
[![GitHub Release](https://img.shields.io/github/v/release/ame1973/nexa-home)](https://github.com/ame1973/nexa-home/releases)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](readme.md) | **繁體中文** | [简体中文](readme.zh-Hans.md) | [日本語](readme.ja.md)

[官方網站](https://nexa.huanxiang.io/zh-Hant.html) · [介面截圖](#介面截圖) · [快速開始](#快速開始) · [核心功能](#核心功能) · [文件導覽](#文件導覽) · [參與貢獻](#參與貢獻) · [最新版本](https://github.com/ame1973/nexa-home/releases/latest)

</div>

![分組卡片 · 未來玻璃 · 桌面首頁的收藏與影音娛樂分類](site/images/home-zh-Hant.png)

## 快速開始

**首次在本機安裝**時，請在瀏覽器所在的電腦執行以下命令。使用 Docker Engine 28.0 以上版本，搭配支援 `serve-local` 的 Linux amd64 或 arm64 容器映像。

```sh
docker run -d --pull always \
  --name nexa-home \
  -p 127.0.0.1:8080:8080 \
  -v nexa-home-data:/data \
  ghcr.io/ame1973/nexa-home:latest \
  serve-local
```

1. 等待 `docker ps` 顯示 `healthy`，再開啟 <http://127.0.0.1:8080/setup>。
2. 在本機執行 `docker logs nexa-home`，用一次性權杖建立管理員。系統沒有預設密碼。權杖有效期為 30 分鐘，請勿分享權杖或啟動日誌。
3. 登入後開啟「**管理 → 服務 → 新增服務**」，選擇範本，填入自己部署的服務網址並儲存。

> [!WARNING]
> `serve-local` 會啟用 HTTP Cookie，僅供本機使用。預設橋接網路中的其他容器及 Docker 或主機管理員仍可連到後端。從其他裝置存取前，請先[設定 HTTPS 與安全 Cookie](docs/zh-Hant/deployment.md#https-與代理信任)。

**升級或改用 Compose？** 請先[備份](docs/zh-Hant/backup-and-recovery.md#升級流程)並[核對資料卷](docs/zh-Hant/deployment.md#更新-docker-run-安裝)。上述命令使用 `nexa-home-data`，隨附的 Compose 專案使用 `nexa-home_nexa_data`。沿用資料卷前請先停止舊執行個體。拉取 `latest` 後仍需重新建立容器才會套用新映像。

## 核心功能

- **快速找到服務**　按 <kbd>/</kbd> 搜尋名稱、描述與標籤。把常用服務加入收藏，或在瀏覽器中為工作和家庭分別建立儀表板。
- **搭配版面與配色**　分別挑選首頁版面和色盤，搭配明暗模式、背景圖片與自訂 CSS。個人樣式儲存在瀏覽器，管理員也能設定共用外觀。
- **管理服務**　從 700 多個範本中選擇並填入自己的網址，或匯入 CSV。使用篩選器找出服務、批次更新標籤，儲存前先預覽卡片。
- **查看服務狀態**　為可信任的 HTTP(S) 端點啟用檢查。在「健康總覽」點選狀態即可篩選服務，也能查看近期事件或設定 Webhook 通知。
- **管理存取與備份**　選擇公開或私人首頁，切換 12 種介面語言，匯出含圖片的可攜式備份。主畫面捷徑需要網路連線，並遵循登入設定。

## 介面截圖

[比較五種首頁版面](https://nexa.huanxiang.io/zh-Hant.html#layouts)

頁首的截圖搭配「分組卡片」與「未來玻璃」。以下畫面使用同一組範例服務。切換版面會改變字型、背景、按鈕與卡片樣式，服務順序保持不變。

| 精簡索引 · 石墨 | 側邊標題 · 潮汐 |
| --- | --- |
| ![精簡索引 · 石墨](site/images/layout-graphite-zh-Hant.png) | ![側邊標題 · 潮汐](site/images/layout-tide-zh-Hant.png) |

| 分類書架 · 森序 | 置中圖庫 · 沙丘 |
| --- | --- |
| ![分類書架 · 森序](site/images/layout-forest-zh-Hant.png) | ![置中圖庫 · 沙丘](site/images/layout-dune-zh-Hant.png) |

### 管理後台

點選服務、分類或標籤的統計卡片即可進入對應清單。瀏覽器會記住側邊欄的收合狀態。

![管理總覽中的服務篩選器與備份提醒](site/images/management-zh-Hant.png)

| 手機首頁 | 手機服務編輯器 |
| --- | --- |
| ![潮汐色盤下的收藏清單](site/images/home-mobile-zh-Hant.png) | ![Jellyfin 即時預覽與六個編輯區段的捷徑](site/images/editor-mobile-zh-Hant.png) |

## 文件導覽

| 指南 | 內容 |
| --- | --- |
| [使用指南](docs/zh-Hant/user-guide.md) | 新增服務、搜尋、匯入 CSV 與管理存取權 |
| [服務目錄](docs/zh-Hant/service-catalog.md) | 使用 700 多種範本或新增範本 |
| [部署](docs/zh-Hant/deployment.md) | Docker Compose、HTTPS、Linux 執行檔與疑難排解 |
| [備份與復原](docs/zh-Hant/backup-and-recovery.md) | 匯出資料、升級與回復舊版 |
| [主題](docs/zh-Hant/themes.md) | 調整外觀、編輯 CSS 與復原版面 |
| [開發指南](docs/zh-Hant/development.md) | 從原始碼建置與執行測試 |

[HTTP API](api/openapi.yaml) · [更新紀錄](CHANGELOG.zh-Hant.md) · [安全政策](SECURITY.zh-Hant.md)

## 參與貢獻

歡迎改善文件、翻譯、服務目錄或程式碼。[貢獻指南](docs/zh-Hant/development.md#參與貢獻)列出相關檔案與測試方式。

歡迎透過 [GitHub Issues](https://github.com/ame1973/nexa-home/issues) 回報錯誤或提出功能建議。回報錯誤時，請附上版本、部署方式及使用範例資料重現問題的步驟。

安全漏洞請依[安全政策](SECURITY.zh-Hant.md)私下通報。

## 授權

Nexa Home 採用 [MIT 授權](LICENSE)。第三方相依套件保留各自的授權。重新散布時請保留 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。執行期映像在 `/usr/share/licenses/nexa-home/` 包含這兩份檔案。授權原文不因翻譯而變更，詳見[第三方授權來源說明](licenses/readme.zh-Hant.md)。
