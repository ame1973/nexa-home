<div align="center">

<img src="site/images/nexa-home-logo.svg" alt="" width="180" height="180">

# Nexa Home

**セルフホストのサービスに、ひとつの居場所を。**

NAS、Homelab、普段使いのリンクのためのシンプルな個人用ランチャー。<br>
Go の単一プロセスとローカル SQLite で動作し、別途データベースサービスは必要ありません。

**[最新リリース](https://github.com/ame1973/nexa-home/releases/latest)** · 一括管理、最近のヘルスイベント、任意の通知、インストール可能なショートカット。

[English](readme.md) | [繁體中文](readme.zh-Hant.md) | [简体中文](readme.zh-Hans.md) | **日本語**

[紹介サイト](https://nexa.huanxiang.io/ja.html) · [主な機能](#主な機能) · [クイックスタート](#クイックスタート) · [ドキュメント](#ドキュメント) · [リリース](https://github.com/ame1973/nexa-home/releases)

</div>

![サンプルサービスを表示した Nexa Home のデスクトップ画面](site/images/home-ja.png)

## 主な機能

- お気に入り、カテゴリ、タグ、一括変更、キーボードで使える検索でサービスを整理。
- 5 種類のレイアウトと配色、背景、ガラス効果、安全に復旧できる高度な CSS を選択。
- 信頼できる HTTP(S) エンドポイントの任意の監視、最近のヘルスイベント、通知に対応。
- 公開／非公開ホーム、検証済みアイコンのアップロード、画像を含むポータブルバックアップ。
- アラビア語の右から左の表示を含む 12 の表示言語に対応。ホーム画面に追加できますが、オフライン利用やログインの省略はできません。

詳しい操作と制限は[ユーザーガイド（英語）](docs/user-guide.md)を参照してください。

## クイックスタート

**新規インストール**には Docker Engine 28.0 以降と、公開済みの Linux amd64／arm64 イメージを使用します。Compose、ソースのチェックアウト、Node、Go、ローカルビルドは不要です。ブラウザーを使用する同じホストで実行してください。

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

`docker ps` でコンテナーが正常と表示されたら、そのホストで **http://127.0.0.1:8080/setup** を開き、`docker logs nexa-home` でワンタイムトークンをローカルで確認して管理者を作成します。既定のアカウントやパスワードはありません。トークンは 30 分で失効します。トークンや起動ログを共有しないでください。

> [!WARNING]
> この HTTP の例は隔離されたループバックアクセス専用です。別の端末のブラウザーからホストの `127.0.0.1` には接続できません。`nexa-home-net` は Nexa Home と信頼できるプロキシ専用にしてください。接続されたコンテナーや Docker／ホストの管理者はバックエンドに直接アクセスできます。リモートアクセスには HTTPS、正確な公開 Origin、セキュア Cookie が必要です。この HTTP 設定をインターネットに公開しないでください。[デプロイガイド（英語）](docs/deployment.md)を参照してください。

`latest` タグはリリースに伴い変わることがあります。新しいイメージを取得しても、既存のコンテナーは自動更新されません。`nexa-home-data` ボリュームはデータを永続化し、付属の Compose ボリュームとは**異なります**。既存のインストールを切り替える、またはアップグレードする前にバックアップを作成し、旧サービスを停止してから、[デプロイ](docs/deployment.md)と[バックアップのガイド（英語）](docs/backup-and-recovery.md)に従ってください。1 つのボリュームに対して 2 つの書き込み元を同時に実行しないでください。

## スクリーンショット

| サービス管理                                                                      | スマートフォン画面                                                                           |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| ![サンプルサービスを表示した Nexa Home の管理画面](site/images/management-ja.png) | ![サンプルサービスを表示した Nexa Home のスマートフォン画面](site/images/home-mobile-ja.png) |

スクリーンショットは実際のアプリケーションで撮影し、サンプルデータを使用しています。

## ドキュメント

- [ユーザーガイド（英語）](docs/user-guide.md) — サービス、言語、監視、使用上の制限。
- [デプロイ（英語）](docs/deployment.md) — Docker Compose、リモート HTTPS、設定、ネイティブ実行ファイル。
- [バックアップと復旧（英語）](docs/backup-and-recovery.md) — ポータブルエクスポート、停止後のアーカイブ、アップグレード、ロールバック。
- [テーマと高度な CSS（英語）](docs/themes.md) — 外観、カスタムスタイル、安全な復旧。
- [開発と検証（英語）](docs/development.md) — ソースビルド、テスト、ローカルブラウザーでの検証。
- [セキュリティ（英語）](SECURITY.md) · [変更履歴（英語）](CHANGELOG.md) · [HTTP API](api/openapi.yaml)

## ライセンス

Nexa Home は [MIT ライセンス](LICENSE)の下で提供されます。第三者の依存関係にはそれぞれのライセンスが適用されます。再配布する際は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を保持してください。実行時イメージには両ファイルが `/usr/share/licenses/nexa-home/` に含まれます。ライセンスの原文は翻訳によって変更されません。[第三者ライセンスの出典（英語）](licenses/readme.md)を参照してください。
