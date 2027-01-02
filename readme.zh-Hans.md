<div align="center">

<img src="site/images/nexa-home-logo.svg" alt="" width="128" height="128">

# Nexa Home

**为 NAS、家庭服务器和常用链接打造的自托管主页。**<br>
在手机或电脑上搜索服务、查看状态、打开收藏。单个 Go 可执行文件内嵌网页界面，数据存储在本地 SQLite 中。

[![Release](https://github.com/ame1973/nexa-home/actions/workflows/release.yaml/badge.svg?branch=master)](https://github.com/ame1973/nexa-home/actions/workflows/release.yaml)
[![GitHub Release](https://img.shields.io/github/v/release/ame1973/nexa-home)](https://github.com/ame1973/nexa-home/releases)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](readme.md) | [繁體中文](readme.zh-Hant.md) | **简体中文** | [日本語](readme.ja.md)

[官方网站](https://nexa.huanxiang.io/zh-Hans.html) · [界面截图](#界面截图) · [快速开始](#快速开始) · [核心功能](#核心功能) · [文档导航](#文档导航) · [参与贡献](#参与贡献) · [最新版本](https://github.com/ame1973/nexa-home/releases/latest)

</div>

![分组卡片 · 未来玻璃 · 桌面首页的收藏和影音娱乐分类](site/images/home-zh-Hans.png)

## 快速开始

**首次在本机安装**时，请在运行浏览器的电脑上执行以下命令。需要 Docker Engine 28.0 或更高版本，以及支持 `serve-local` 的 Linux amd64 或 arm64 容器镜像。

```sh
docker run -d --pull always \
  --name nexa-home \
  -p 127.0.0.1:8080:8080 \
  -v nexa-home-data:/data \
  ghcr.io/ame1973/nexa-home:latest \
  serve-local
```

1. 等待 `docker ps` 显示 `healthy`，打开 <http://127.0.0.1:8080/setup>。
2. 在本机运行 `docker logs nexa-home`，用一次性令牌创建管理员。系统没有默认密码。令牌有效期为 30 分钟，请勿分享令牌或启动日志。
3. 登录后打开「**管理 → 服务 → 添加服务**」，选一个模板，填入自己部署的服务地址并保存。

> [!WARNING]
> `serve-local` 会启用 HTTP Cookie，仅适合本机访问。默认桥接网络中的其他容器以及 Docker 或主机管理员仍可连接后端。从其他设备访问前，请先[配置 HTTPS 和安全 Cookie](docs/zh-Hans/deployment.md#https-与代理信任)。

**升级或改用 Compose？** 请先[备份](docs/zh-Hans/backup-and-recovery.md#升级流程)并[核对数据卷](docs/zh-Hans/deployment.md#更新-docker-run-安装)。上面的命令使用 `nexa-home-data`，仓库提供的 Compose 项目使用 `nexa-home_nexa_data`。复用数据卷前请停止旧实例。拉取 `latest` 后需要重新创建容器才能使用新镜像。

## 核心功能

- **快速查找服务**　按 <kbd>/</kbd> 搜索名称、描述和标签。将常用服务加入收藏，或在浏览器中为工作和家庭分别创建仪表板。
- **搭配布局与配色**　独立选择首页布局和调色板，搭配明暗模式、背景图片和自定义 CSS。个人样式保存在浏览器中，管理员也可以设置共享外观。
- **管理服务**　从 700 多个预设中选择并填写自己的网址，或导入 CSV。筛选服务、批量更新标签，保存前先预览卡片。
- **查看服务状态**　为可信的 HTTP(S) 端点启用检查。在“健康总览”点击状态即可筛选服务，还能查看近期事件或配置 Webhook 通知。
- **管理访问与备份**　选择公开或私有主页，切换 12 种界面语言，导出包含图片的便携备份。主屏幕快捷方式需要网络连接，并遵循登录设置。

## 界面截图

[比较五种首页布局](https://nexa.huanxiang.io/zh-Hans.html#layouts)

页首截图搭配了「分组卡片」和「未来玻璃」。以下画面使用同一组示例服务。切换布局会改变字体、背景、按钮和卡片样式，服务顺序保持不变。

| 精简索引 · 石墨 | 侧边标题 · 潮汐 |
| --- | --- |
| ![精简索引 · 石墨](site/images/layout-graphite-zh-Hans.png) | ![侧边标题 · 潮汐](site/images/layout-tide-zh-Hans.png) |

| 分类书架 · 森序 | 居中画廊 · 沙丘 |
| --- | --- |
| ![分类书架 · 森序](site/images/layout-forest-zh-Hans.png) | ![居中画廊 · 沙丘](site/images/layout-dune-zh-Hans.png) |

### 管理后台

点击服务、分类或标签的统计卡片即可进入对应列表。浏览器会记住侧边栏的折叠状态。

![管理概览中的服务筛选器和备份提醒](site/images/management-zh-Hans.png)

| 手机首页 | 手机服务编辑器 |
| --- | --- |
| ![潮汐配色下的收藏列表](site/images/home-mobile-zh-Hans.png) | ![Jellyfin 实时预览和六个编辑区域的快捷入口](site/images/editor-mobile-zh-Hans.png) |

## 文档导航

| 指南 | 内容 |
| --- | --- |
| [使用指南](docs/zh-Hans/user-guide.md) | 添加服务、搜索、导入 CSV 和管理访问权限 |
| [服务目录](docs/zh-Hans/service-catalog.md) | 使用 700 多种模板或贡献新模板 |
| [部署](docs/zh-Hans/deployment.md) | Docker Compose、HTTPS、Linux 可执行文件与故障排查 |
| [备份与恢复](docs/zh-Hans/backup-and-recovery.md) | 导出数据、升级与回滚 |
| [主题](docs/zh-Hans/themes.md) | 调整外观、编辑 CSS 和恢复布局 |
| [开发指南](docs/zh-Hans/development.md) | 从源码构建和运行测试 |

[HTTP API](api/openapi.yaml) · [更新记录](CHANGELOG.zh-Hans.md) · [安全策略](SECURITY.zh-Hans.md)

## 参与贡献

欢迎改进文档、翻译、服务目录或代码。[贡献指南](docs/zh-Hans/development.md#参与贡献)列出了对应的源文件和测试命令。

可以通过 [GitHub Issues](https://github.com/ame1973/nexa-home/issues) 反馈问题或提出功能建议。报告故障时，请附上版本、部署方式和使用示例数据复现问题的步骤。

安全漏洞请按[安全策略](SECURITY.zh-Hans.md)私下报告。

## 许可

Nexa Home 采用 [MIT 许可](LICENSE)。第三方依赖保留各自的许可。重新分发时请保留 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。运行时镜像在 `/usr/share/licenses/nexa-home/` 包含这两份文件。许可原文不因翻译而改变，详见[第三方许可来源说明](licenses/readme.zh-Hans.md)。
