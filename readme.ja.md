<div align="center">

<img src="site/images/nexa-home-logo.svg" alt="" width="128" height="128">

# Nexa Home

**NAS や自宅サーバーのサービス、よく使うリンクをまとめるセルフホスト型ダッシュボード。**<br>
Web UI を組み込んだ単一の Go 実行ファイルで動作し、データはローカルの SQLite に保存します。

[![Release](https://github.com/ame1973/nexa-home/actions/workflows/release.yaml/badge.svg?branch=master)](https://github.com/ame1973/nexa-home/actions/workflows/release.yaml)
[![GitHub Release](https://img.shields.io/github/v/release/ame1973/nexa-home)](https://github.com/ame1973/nexa-home/releases)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](readme.md) | [繁體中文](readme.zh-Hant.md) | [简体中文](readme.zh-Hans.md) | **日本語**

[公式サイト](https://nexa.huanxiang.io/ja.html) · [クイックスタート](#クイックスタート) · [主な機能](#主な機能) · [ドキュメント](#ドキュメント) · [コントリビュート](#コントリビュート) · [最新リリース](https://github.com/ame1973/nexa-home/releases/latest)

</div>

![サンプルサービスを表示した Nexa Home のデスクトップ画面](site/images/home-ja.png)

## クイックスタート

**この端末に初めてインストールする場合**は、ブラウザーを使う端末で次のコマンドを実行します。Docker Engine 28.0 以降と、`serve-local` に対応した Linux amd64 または arm64 のイメージが必要です。

```sh
docker run -d --pull always \
  --name nexa-home \
  -p 127.0.0.1:8080:8080 \
  -v nexa-home-data:/data \
  ghcr.io/ame1973/nexa-home:latest \
  serve-local
```

1. `docker ps` に `healthy` と表示されたら、<http://127.0.0.1:8080/setup> を開きます。
2. 端末で `docker logs nexa-home` を実行し、ワンタイムトークンを使って管理者を作成します。初期パスワードはありません。トークンの有効期限は 30 分です。トークンと起動ログは非公開にしてください。
3. ログイン後に「**管理 → サービス → サービスを追加**」を開き、テンプレートを選んで自分のサービスの URL を入力し、保存します。

> [!WARNING]
> `serve-local` はローカル用に HTTP Cookie を有効にします。既定のブリッジ上の他のコンテナーと Docker やホストの管理者もバックエンドに接続できます。他の端末から利用する前に [HTTPS とセキュア Cookie を設定](docs/ja/deployment.md#https-とプロキシの信頼設定)してください。

**更新や Compose への移行を行う場合**は、[バックアップ](docs/ja/backup-and-recovery.md#アップグレード手順)を取り、[ボリュームを確認](docs/ja/deployment.md#docker-run-で導入した環境の更新)してください。上のコマンドは `nexa-home-data`、付属の Compose は `nexa-home_nexa_data` を使用します。再利用する前に旧インスタンスを停止します。`latest` を取得した後、新しいイメージを適用するにはコンテナーを作り直します。

## 主な機能

- **整理と検索**。お気に入り、カテゴリー、タグで分類し、サービスの複製、CSV からの取り込みや一括編集ができます。<kbd>/</kbd> で検索を開始します。
- **稼働状況の確認**。信頼できる HTTP(S) エンドポイントを監視し、直近のイベントを確認できます。Webhook 通知も設定できます。
- **ホームのカスタマイズ**。公開範囲を選び、5 種類のレイアウトに配色、背景、独自の CSS を組み合わせます。
- **他の端末での利用**。画像を含むバックアップ、12 言語の UI、ホーム画面への追加に対応します。ショートカットの利用には接続が必要で、通常のログイン設定が適用されます。

## スクリーンショット

| サービス管理                                                                      | スマートフォン画面                                                                           |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| ![サンプルサービスを表示した Nexa Home の管理画面](site/images/management-ja.png) | ![サンプルサービスを表示した Nexa Home のスマートフォン画面](site/images/home-mobile-ja.png) |

## ドキュメント

| ガイド | 内容 |
| --- | --- |
| [ユーザーガイド](docs/ja/user-guide.md) | サービスの追加、検索、CSV の取り込み、アクセス設定 |
| [サービスカタログ](docs/ja/service-catalog.md) | 700 種類以上のテンプレートの利用と追加 |
| [デプロイ](docs/ja/deployment.md) | Docker Compose、HTTPS、Linux 実行ファイル、トラブルシューティング |
| [バックアップと復旧](docs/ja/backup-and-recovery.md) | データの書き出し、更新、ロールバック |
| [テーマ](docs/ja/themes.md) | 外観設定、CSS の編集、表示の復旧 |
| [開発ガイド](docs/ja/development.md) | ソースからのビルドとテスト |

[HTTP API](api/openapi.yaml) · [変更履歴](CHANGELOG.ja.md) · [セキュリティ](SECURITY.ja.md)

## コントリビュート

ドキュメントや翻訳の修正、サービスの追加、コードの改善を歓迎します。[貢献ガイド](docs/ja/development.md#コントリビュート)で対象ファイルとテスト手順を確認できます。

不具合や機能の提案は [GitHub Issues](https://github.com/ame1973/nexa-home/issues) で受け付けています。不具合にはバージョン、導入方法、架空のデータでの再現手順を添えてください。

脆弱性は[セキュリティポリシー](SECURITY.ja.md)に従い、非公開でご報告ください。

## ライセンス

Nexa Home は [MIT ライセンス](LICENSE)の下で提供されます。第三者の依存関係にはそれぞれのライセンスが適用されます。再配布する際は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を保持してください。実行時イメージには両ファイルが `/usr/share/licenses/nexa-home/` に含まれます。ライセンスの原文は翻訳によって変更されません。[第三者ライセンスの出典](licenses/readme.ja.md)を参照してください。
