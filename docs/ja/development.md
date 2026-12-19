# 開発と検証

[English](../development.md) | [繁體中文](../zh-Hant/development.md) | [简体中文](../zh-Hans/development.md) | **日本語**

## コントリビュート

ドキュメント、翻訳、サービスカタログ、コードの改善を歓迎します。

| 変更 | 対象 | 最初に行うチェック |
| --- | --- | --- |
| 文書とサイト | [README](../../readme.ja.md)、[ユーザーガイド](user-guide.md)、[サイト](../../site/) | `npm run test:docs`、`npm run test:site` |
| テンプレート | [カタログの保守](service-catalog.md#フォルダー構成と保守) | `npm run catalog:build`、`npm run test:build` |
| UI と翻訳 | [フロントエンド](../../apps/web/src/)、[言語ファイル](../../apps/web/src/locales/) | `npm run typecheck`、`npm run lint:web`、`npm run test:web` |
| HTTP API | [OpenAPI](../../api/openapi.yaml)、[バックエンド](../../internal/) | `npm run generate`、`npm run lint:api`、`npm run test:contract` |
| Go | [エントリーポイント](../../cmd/nexa-home/)、[内部パッケージ](../../internal/) | `npm run build:web` の後に `go test ./api/... ./cmd/... ./db/... ./internal/...` |

1. Linux でリポジトリのルートから[依存関係をインストール](#ソースからビルド)します。文書の検証には `sh` を使います。
2. ブランチを作り、一つのプルリクエストに一つの目的を持たせます。文書は各言語の見出しと例を揃えます。
3. 課題、再現方法、行ったチェックを記載します。画面の例には架空のデータを使います。

不具合の報告にはバージョン、環境、再現手順、期待した結果、実際の結果を添えてください。脆弱性は[非公開で報告](../../SECURITY.ja.md#対象と報告方法)します。起動ログ、トークン、非公開 URL、バックアップは公開しないでください。

## ソースからビルド

Linux、npm、[package.json](../../package.json) 指定の Node.js（26.15.0 以降の 26.x）、[go.mod](../../go.mod) 指定の Go を使います。生成される実行ファイルにはフロントエンドが含まれます。

```sh
npm ci --ignore-scripts
npm run build
./bin/nexa-home version
```

`npm run build:web` は `internal/web/dist/` に出力します。実行ファイルや埋め込み Web パッケージをコンパイルする前に実行し、生成物は直接編集しません。ブラウザー用のファイルは `/static/`、保護されたアイコン API は `/assets/{id}` です。

`npm run build` は `NEXA_BUILD_VERSION`、現在のコミットと一致するバージョンタグ、開発用パッケージの基準値の順に選びます。[実行方法](deployment.md#ネイティブ実行ファイル)を参照してください。

フロントエンドのビルド後、Linux arm64 向けにクロスコンパイルできます。

```sh
VERSION=$(node scripts/release.mjs version) &&
  GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -trimpath \
    -ldflags "-X main.version=$VERSION" \
    -o bin/nexa-home-linux-arm64 ./cmd/nexa-home
```

## フロントエンドの開発

ビルド後、専用データ領域を使い一般ユーザーでバックエンドを起動します。

```sh
mkdir -p -m 700 "$PWD/.local/nexa-dev" &&
NEXA_LISTEN=127.0.0.1:8080 \
NEXA_DATA_DIR="$PWD/.local/nexa-dev" \
NEXA_PUBLIC_ORIGIN=http://127.0.0.1:5173 \
NEXA_ALLOW_HTTP_COOKIE=true \
./bin/nexa-home
```

別のターミナルで `npm run dev:web` を実行します。Vite の表示が `http://127.0.0.1:5173` なら <http://127.0.0.1:5173/setup> でバックエンドのトークンを入力します。別ポートなら `NEXA_PUBLIC_ORIGIN` を実際のオリジンに合わせてバックエンドを再起動します。

Vite は `/api` と `/assets` を `127.0.0.1:8080` に転送します。HTTP はローカル開発だけに使い、本番は[フロントエンド内蔵の実行ファイル](deployment.md#ネイティブ実行ファイル)で運用します。

## テストとブラウザー検証

```sh
npm run check:generated
npm run lint:api
npm run test:contract
npm run typecheck
npm run lint:web
npm run test:build
npm run test:security-policy
npm run test:docs
npm run test:site
npm run test:web
npm run build
npm run notices -- --check

go test -race -cover -count=1 ./api/... ./cmd/... ./db/... ./internal/...
go vet ./api/... ./cmd/... ./db/... ./internal/...

# A matching Playwright Chromium installation is required.
npm exec -- playwright install chromium
npm run test:e2e:smoke
npm run test:e2e
```

Go の検査対象は `api/`、`cmd/`、`db/`、`internal/` です。Go のソースルートを追加した場合は CI の対象も更新してください。

### ブラウザーテスト

ブランチ、プルリクエスト、公開を伴わない計画は軽量な amd64 検証です。リリース時には amd64 と arm64 のネイティブイメージ、両 Compose、セキュリティ検査を実行します。日常の確認には `npm run test:e2e:smoke` を使います。GitHub Actions では Chromium を実行しないため、リリース前にローカルで `npm run test:e2e` を実行します。`npm run test:site` は静的な構造とリンクを確認します。

テストごとに非公開の新規ディレクトリで Go 実行ファイルを起動します。初期設定、ログイン、CRUD、並べ替え、復元、CSP、セッション失効、タッチ領域、axe のコントラスト、1,000 件の入力から描画までを検証します。認証情報を残さないためトレース、録画、失敗時の自動撮影は無効です。明示的な撮影ではサンプルデータと空の認証欄を使います。

ローカル起動を 3 エンジンで試すには必要なライブラリを導入し、ビルド後に実行します。実機の Safari は別途確認します。

```sh
npm exec -- playwright install chromium firefox webkit
npm exec -- playwright test e2e/local.spec.ts --browser=all
```

### コンテナーテストとスキャン

Docker CLI とデーモンは `image inspect --platform` に API 1.49 以上、`image save --platform` に 1.48 以上が必要です。OCI 往復テストには containerd と `--output type=docker,oci-mediatypes=true` も必要です。[検証用ビルド](deployment.md#コンテナーの検証)を参照してください。

`npm run test:container` は Docker／Compose、tar、OpenSSL を使い、隔離した環境で起動、永続化、復旧、HTTPS、Secure Cookie、オリジンを確認します。ホスト CA や特権エミュレーターは導入しません。`npm run scan:image` はデーモンソケットを渡さず固定版 Trivy で保存イメージを検査します。未対応の検出は失敗となり、除外理由と出典は Git 対象外のレポートに残ります。

### API ファイルの生成

[api/openapi.yaml](../../api/openapi.yaml) を編集し、`npm run generate` で JSON と TypeScript の差分を確認します。クリーンな状態で `npm run check:generated` を実行してずれを検出します。
