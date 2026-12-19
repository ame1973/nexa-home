# 保管しているライセンスの出典

[English](readme.md) | [繁體中文](readme.zh-Hant.md) | [简体中文](readme.zh-Hans.md) | **日本語**

本体のライセンスは [LICENSE](../LICENSE)、再配布に必要な第三者の著作権表示とライセンスは [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) にあります。`npm run notices -- --check` で固定した npm 依存関係と使用する Go モジュールとの一致を確認できます。

次の 5 点を個別に保管しています。

- `shadcn-ui.txt` は取り込んだ shadcn/ui 部品の MIT ライセンスです。[原文](https://github.com/shadcn-ui/ui/blob/8a3536678a528cc012b9e62484290e79d0be410f/LICENSE.md)
- `react-remove-scroll-bar-2.3.8.txt` は MIT 表記の npm 配布物に原文がないため、[上流のライセンス](https://github.com/theKashey/react-remove-scroll-bar/blob/8ca9ba5ea52de03308fe8ced94f7b159a44d28ff/LICENSE)と帰属表示をそのまま保持しています。対象 blob は `7c08c3990396ecefd90f99ff5d9a34f26f5b5616` です。更新時には再確認が必要です。
- `mozilla-ca-certificates.txt` は固定ビルダーの Alpine CA バンドルの出典、ソースとパッケージのハッシュ、証明書ツールの原文です。Alpine のレシピと SBOM の異なるライセンス表記を両方保持しています。
- `MPL-2.0.txt` は Mozilla 証明書ソースの Mozilla Public License 2.0 原文です。
- `service-catalog-MIT.txt` はカタログのスナップショットに付属する MIT 表示です。ロゴの権利やブランド条件は別途確認してください。

その他の原文は npm パッケージ、Go モジュール、ツールチェーン内の通常ファイルから読み取ります。ネットワーク取得や権利者の推測は行いません。ビルダー変更時は CA 表示を再確認し、コンテナーテストでもハッシュを検証します。テスト、スキャン、ビルド、エミュレーション用ツールは実行イメージに含めません。
