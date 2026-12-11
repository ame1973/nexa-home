<div align="center">

<img src="site/images/nexa-home-logo.svg" alt="" width="180" height="180">

# Nexa Home

**讓自架服務，有一個共同的家。**

為 NAS、Homelab 與日常連結打造的簡潔個人啟動器。<br>
單一 Go 程序、本機 SQLite，不必另外架設資料庫服務。

**[最新發行版本](https://github.com/ame1973/nexa-home/releases/latest)** · 提供批次管理、近期健康事件、可選通知與可安裝捷徑。

[English](readme.md) | **繁體中文** | [简体中文](readme.zh-Hans.md) | [日本語](readme.ja.md)

[介紹網站](https://nexa.huanxiang.io/zh-Hant.html) · [核心功能](#核心功能) · [快速開始](#快速開始) · [文件導覽](#文件導覽) · [發行版本](https://github.com/ame1973/nexa-home/releases)

</div>

![Nexa Home 桌面啟動器，顯示範例服務](site/images/home-zh-Hant.png)

## 核心功能

- 使用我的最愛、分類、標籤、批次變更及支援鍵盤的搜尋整理服務；新增服務時可搜尋自架服務目錄並套用本地化分類描述與內建標誌。
- 選擇五種版面與色盤、背景、玻璃效果，以及可安全復原的進階 CSS。
- 可選擇監控可信任的 HTTP(S) 端點、查看近期健康事件及設定通知。
- 選擇公開或私人首頁、上傳經驗證的圖示，並匯出含圖片的可攜式備份。
- 支援 12 種介面語言，包含阿拉伯文由右至左排版；可安裝主畫面捷徑，但不提供離線存取或繞過登入。

詳細操作與限制請見[使用指南](docs/zh-Hant/user-guide.md)；新增服務範本與目錄來源請見[自架服務目錄說明](docs/zh-Hant/service-catalog.md)。

## 快速開始

**全新安裝**可使用 Docker Engine 28.0 或更新版本及已發布的 Linux amd64／arm64 映像，不需要 Compose、原始碼工作目錄、Node、Go 或本機建置。請在瀏覽器所在的同一主機執行：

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

待 `docker ps` 顯示容器健康後，在該主機開啟 **http://127.0.0.1:8080/setup**，透過 `docker logs nexa-home` 在本機讀取一次性權杖並建立管理員。系統沒有預設帳戶或密碼。權杖 30 分鐘後到期；請勿分享權杖或啟動日誌。

> [!WARNING]
> 此 HTTP 範例僅供隔離的回送位址存取。其他裝置的瀏覽器無法使用主機的 `127.0.0.1`。`nexa-home-net` 僅供 Nexa Home 與可信任代理使用；加入該網路的容器及 Docker／主機管理員可直接連到後端。遠端存取須設定 HTTPS、精確的公開 Origin 與安全 Cookie；不可將此 HTTP 設定暴露至網際網路。詳見[部署指南](docs/zh-Hant/deployment.md)。

`latest` 標籤可能隨發行版本變動；拉取新映像不會自動更新既有容器。`nexa-home-data` 資料卷會持久保存資料，且與提供的 Compose 資料卷**不同**。切換或升級既有安裝前，請先備份、停止舊服務，並依照[部署](docs/zh-Hant/deployment.md)與[備份指南](docs/zh-Hant/backup-and-recovery.md)操作。不可讓兩個寫入者共用一個資料卷。

## 畫面

| 管理服務                                                                | 手機畫面                                                                   |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| ![Nexa Home 管理畫面，顯示範例服務](site/images/management-zh-Hant.png) | ![Nexa Home 手機啟動器，顯示範例服務](site/images/home-mobile-zh-Hant.png) |

截圖來自實際應用程式，服務資料均為範例。

## 文件導覽

- [使用指南](docs/zh-Hant/user-guide.md) — 服務、語言、監控及使用限制。
- [自架服務目錄](docs/zh-Hant/service-catalog.md) — 範本來源、授權標示與本地化描述維護方式。
- [部署](docs/zh-Hant/deployment.md) — Docker Compose、遠端 HTTPS、設定及原生執行檔。
- [備份與復原](docs/zh-Hant/backup-and-recovery.md) — 可攜式匯出、停機封存、升級與版本回復。
- [主題與進階 CSS](docs/zh-Hant/themes.md) — 外觀、自訂樣式及安全復原。
- [開發與驗證](docs/zh-Hant/development.md) — 原始碼建置、測試及本機瀏覽器檢查。
- [安全說明](SECURITY.zh-Hant.md) · [更新紀錄](CHANGELOG.zh-Hant.md) · [HTTP API](api/openapi.yaml)

## 授權

Nexa Home 採用 [MIT 授權](LICENSE)。第三方相依套件保留各自的授權；重新散布時請保留 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。執行期映像在 `/usr/share/licenses/nexa-home/` 包含這兩份檔案。授權原文不因翻譯而變更，詳見[第三方授權來源說明](licenses/readme.zh-Hant.md)。
