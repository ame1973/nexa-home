<div align="center">

<img src="site/images/nexa-home-logo.svg" alt="" width="180" height="180">

# Nexa Home

**让自托管服务，有一个共同的家。**

为 NAS、Homelab 与日常链接打造的简洁个人启动器。<br>
单一 Go 进程、本地 SQLite，无需额外部署数据库服务。

**[最新发行版本](https://github.com/ame1973/nexa-home/releases/latest)** · 提供批量管理、近期健康事件、可选通知和可安装快捷方式。

[English](readme.md) | [繁體中文](readme.zh-Hant.md) | **简体中文** | [日本語](readme.ja.md)

[介绍网站](https://nexa.huanxiang.io/zh-Hans.html) · [核心功能](#核心功能) · [快速开始](#快速开始) · [文档导航](#文档导航) · [发行版本](https://github.com/ame1973/nexa-home/releases)

</div>

![Nexa Home 桌面启动器，显示示例服务](site/images/home-zh-Hans.png)

## 核心功能

- 使用收藏、分类、标签、批量更改及支持键盘的搜索整理服务。
- 选择五种布局与配色、背景、玻璃效果，以及可安全恢复的高级 CSS。
- 可选择监控可信任的 HTTP(S) 端点、查看近期健康事件及配置通知。
- 选择公开或私有首页、上传经过验证的图标，并导出包含图片的可移植备份。
- 支持 12 种界面语言，包括阿拉伯语从右至左布局；可安装主屏幕快捷方式，但不提供离线访问或绕过登录。

详细操作与限制请见[使用指南（繁體中文）](docs/zh-Hant/user-guide.md)。

## 快速开始

**全新安装**可使用 Docker Engine 28.0 或更新版本及已发布的 Linux amd64／arm64 镜像，无需 Compose、源代码工作目录、Node、Go 或本地构建。请在浏览器所在的同一主机运行：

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

待 `docker ps` 显示容器健康后，在该主机打开 **http://127.0.0.1:8080/setup**，通过 `docker logs nexa-home` 在本地读取一次性令牌并创建管理员。系统没有默认账户或密码。令牌 30 分钟后过期；请勿分享令牌或启动日志。

> [!WARNING]
> 此 HTTP 示例仅供隔离的回环地址访问。其他设备的浏览器无法使用主机的 `127.0.0.1`。`nexa-home-net` 仅供 Nexa Home 与可信代理使用；加入该网络的容器及 Docker／主机管理员可直接连接后端。远程访问须配置 HTTPS、精确的公开 Origin 与安全 Cookie；不可将此 HTTP 配置暴露到互联网。详见[部署指南（繁體中文）](docs/zh-Hant/deployment.md)。

`latest` 标签可能随发行版本变化；拉取新镜像不会自动更新现有容器。`nexa-home-data` 数据卷会持久保存数据，且与提供的 Compose 数据卷**不同**。切换或升级现有安装前，请先备份、停止旧服务，并按照[部署](docs/zh-Hant/deployment.md)与[备份指南（繁體中文）](docs/zh-Hant/backup-and-recovery.md)操作。不可让两个写入者共享一个数据卷。

## 画面

| 管理服务                                                                | 手机画面                                                                   |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| ![Nexa Home 管理画面，显示示例服务](site/images/management-zh-Hans.png) | ![Nexa Home 手机启动器，显示示例服务](site/images/home-mobile-zh-Hans.png) |

截图来自实际应用程序，服务数据均为示例。

## 文档导航

- [使用指南（繁體中文）](docs/zh-Hant/user-guide.md) — 服务、语言、监控及使用限制。
- [部署（繁體中文）](docs/zh-Hant/deployment.md) — Docker Compose、远程 HTTPS、配置及原生可执行文件。
- [备份与恢复（繁體中文）](docs/zh-Hant/backup-and-recovery.md) — 可移植导出、停机归档、升级与版本回退。
- [主题与高级 CSS（繁體中文）](docs/zh-Hant/themes.md) — 外观、自定义样式及安全恢复。
- [开发与验证（繁體中文）](docs/zh-Hant/development.md) — 源代码构建、测试及本地浏览器检查。
- [安全说明（繁體中文）](SECURITY.zh-Hant.md) · [更新记录（繁體中文）](CHANGELOG.zh-Hant.md) · [HTTP API](api/openapi.yaml)

## 许可

Nexa Home 采用 [MIT 许可](LICENSE)。第三方依赖保留各自的许可；重新分发时请保留 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。运行时镜像在 `/usr/share/licenses/nexa-home/` 包含这两份文件。许可原文不因翻译而改变，详见[第三方许可来源说明（繁體中文）](licenses/readme.zh-Hant.md)。
