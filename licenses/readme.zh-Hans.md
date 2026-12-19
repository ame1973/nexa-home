# 保留的上游许可来源

[English](readme.md) | [繁體中文](readme.zh-Hant.md) | **简体中文** | [日本語](readme.ja.md)

Nexa Home 自身的授权位于根目录 [LICENSE](../LICENSE)。[THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) 保留再分发所需的第三方版权声明与授权文字。`npm run notices -- --check` 会验证清单是否仍符合已安装的锁定依赖与已导入的 Go 模块。

本文档提供繁体中文阅读说明，不取代或更改许可条款。MIT 与第三方授权的原始文字维持原文，再分发时仍须完整保留。

另行保留五份上游声明与授权文字：

- `shadcn-ui.txt`：复制的 shadcn/ui 组件所采用的 MIT 授权，来源为 [shadcn-ui/ui 的 8a3536678a528cc012b9e62484290e79d0be410f](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/LICENSE.md)。
- `react-remove-scroll-bar-2.3.8.txt`：此 npm 发行版本声明 MIT，但发布包中未包含授权档。因此保留上游项目的 MIT 原文与署名，来源为 [theKashey/react-remove-scroll-bar 的 8ca9ba5ea52de03308fe8ced94f7b159a44d28ff](https://github.com/theKashey/react-remove-scroll-bar/blob/8ca9ba5ea52de03308fe8ced94f7b159a44d28ff/LICENSE)，授权 blob 为 `7c08c3990396ecefd90f99ff5d9a34f26f5b5616`。此替代来源只适用于该版本，依赖包更改时必须重新审查。
- `mozilla-ca-certificates.txt`：固定构建器所用 Alpine CA bundle 的来源、源代码与包哈希，以及源代码中凭证工具的原始声明与授权。Alpine 包配方与构建器 SBOM 的授权表达式不同；声明保留两者，不推测何者正确。
- `MPL-2.0.txt`：Mozilla 凭证原始数据所采用的 Mozilla Public License 2.0 原文。
- `service-catalog-MIT.txt`：导入服务目录快照所保留的 MIT 声明。此声明不代表个别标志均可自由散布；请另行确认应用程序与品牌使用条款。

生成器会直接读取已安装 npm 包、导入的 Go 模块目录及 Go 工具链中的一般授权／声明文件，不会通过网络获取授权，也不会推测版权持有人。固定构建器更改时必须重新审查 CA 声明；容器验收测试亦会检查随附 bundle 的记录哈希。测试、扫描、构建容器与可选模拟工具不会随运行时镜像再分发。
