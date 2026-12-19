# セルフホストサービスのカタログ

[English](../service-catalog.md) | [繁體中文](../zh-Hant/service-catalog.md) | [简体中文](../zh-Hans/service-catalog.md) | **日本語**

## テンプレートから追加する

1. 「管理 → サービス → サービスを追加」で 701 件のアプリから検索します。
2. 名前、表示言語に合わせた説明、ロゴを確認して必要に応じて編集します。
3. **自分の環境の URL** をメイン URL に入力して保存します。検索と選択はローカルで完結します。プロジェクトのサイトは参考情報です。

オープンソースのライセンス表記を優先します。商用、独自、未確認の項目も検索できます。表記はカタログの情報なので利用条件は別途確認してください。

全項目に 12 言語の説明があります。機械翻訳を示す `machine-translated` が付くものがあります。印がない場合の翻訳方法や校閲の有無は不明です。

## フォルダー構成と保守

各サービスのソースは `apps/web/service-catalog/<service-id>/` にあります。

- `metadata.json` にはフォルダー名と一致する固定の `id`、`name`、`website`、`license`、`licenseKind`、`descriptionKey`、`logo`、`deprecated` を指定します。任意の `descriptionSource`、`descriptionSourceUrl`、`descriptionCheckedOn` に英語の説明の出典と確認日を記録できます。
- `logo.png` は 512 × 512 ピクセル以下です。`logo.svg` は静的なローカルコンテンツの検査を通す必要があります。ビルド時にロゴだけが `apps/web/public/service-catalog/<service-id>/` にコピーされます。メタデータや翻訳のソースファイルは公開されません。
- `locales/<locale>.json` は 12 言語すべてに `{ "description": "..." }` を用意します。任意の `"translation": "machine-translated"` で出典を示せます。

追加時は上記を揃え、修正時は該当フォルダーを編集します。提供終了時は `deprecated` を `true` にすると、新規候補から外しながら既存の設定とバックアップ用のロゴを保持できます。

## 変更の検証

`npm run catalog:build` で検証と再生成を行います。フロントエンドのビルド、型検査、テストでも自動実行されます。`apps/web/src/lib/service-catalog.json`、`apps/web/src/lib/catalog-logos.json` と `api/service_catalog_icons.json` は生成物です。

ソフトウェアとロゴや商標の権利は別です。ロゴはサービス識別用です。アプリ以外で再配布する前に利用条件を確認してください。
