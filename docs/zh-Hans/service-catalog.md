# 自托管服务目录

[English](../service-catalog.md) | [繁體中文](../zh-Hant/service-catalog.md) | **简体中文** | [日本語](../ja/service-catalog.md)

## 应用模板

1. 打开「**管理 → 服务 → 添加服务**」，搜索内置目录中的 701 款自托管应用程序。
2. 选择模板，检查名称、当前语言的描述与标志。这些字段都可以修改。
3. 在主要网址填入**自己部署的服务地址**，再保存。搜索与选取都在本机进行，模板中的项目网站仅供参考。

目录优先列出标示开源许可的项目。商业、专有及授权未确认的项目也可搜索。授权标签来自目录数据，使用前请自行查证。

目前每个服务都包含 12 种界面语言的描述。部分译文标记为 `machine-translated`，记录其机器翻译来源并方便后续校订；没有此标记不代表可确认翻译方式或已由人工审校。每项描述都可在服务文件夹中修改。

## 文件夹结构与维护

每个服务各自使用 `apps/web/service-catalog/<service-id>/` 下的来源文件夹：

- `metadata.json` — `id`（须与文件夹名称一致）、`name`、`website`、`license`、`licenseKind`、`descriptionKey`、`logo` 及 `deprecated` 等字段；另可用 `descriptionSource`、`descriptionSourceUrl` 与 `descriptionCheckedOn` 记录英文描述的查阅来源及日期。
- `logo.png` 或 `logo.svg` — 本机标志来源。PNG 不得超过 512 × 512；SVG 必须通过仅保留静态本机内容的安全检查。构建扫描工具只会将标志复制至 `apps/web/public/service-catalog/<service-id>/` 供同源加载，不会公开 metadata 与翻译文件。
- `locales/<locale>.json` — 每种支持语言各一个 `{ "description": "..." }` 文件，也可加入 `"translation": "machine-translated"` 记录译文来源。目录构建器要求 12 种语言文件齐全。

添加服务时，创建服务文件夹、metadata、标志及全部 12 种语言文件。修改指定服务时，只需编辑该服务文件夹。若上游服务已停止维护，可将 `deprecated` 设为 `true`，让它不再出现在添加服务菜单，但既有设置与备份仍可显示原标志。

## 验证更改

运行 `npm run catalog:build` 可验证所有文件夹并重新生成浏览器与 API 索引。网页构建、类型检查及测试流程都会在打包前自动扫描。请勿直接编辑 `apps/web/src/lib/service-catalog.json`、`apps/web/src/lib/catalog-logos.json` 或 `api/service_catalog_icons.json`；三者均由服务文件夹生成。

软件授权信息不一定涵盖标志或商标。此处标志仅用来辨识兼容服务，不代表任何项目背书；若要在本应用程序以外再分发，请先确认适用的标志使用权限。
