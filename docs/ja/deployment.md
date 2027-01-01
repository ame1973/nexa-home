# デプロイ

[English](../deployment.md) | [繁體中文](../zh-Hant/deployment.md) | [简体中文](../zh-Hans/deployment.md) | **日本語**

| 目的 | 手順 |
| --- | --- |
| この端末で試す | [公開イメージで起動](#公開イメージで起動) |
| 常時稼働させる | [Docker run の設定](#docker-run-の設定) または [Compose で起動](#compose-で起動) |
| Compose を設定する | [イメージ、環境変数、ストレージ](#docker-compose) |
| Linux で直接実行する | [ダウンロードと検証](#リリースの取得と検証) → [ローカルで実行](#ローカルで実行) |
| 他の端末から接続する | [HTTPS とプロキシの信頼設定](#https-とプロキシの信頼設定) |
| 別のスタックを監視する | [Docker のサービス監視](#docker-のサービス監視) と [障害通知](#障害通知) |
| 既存の環境を更新する | [バックアップと更新計画](backup-and-recovery.md#アップグレード手順) → [コンテナーの更新](#docker-run-で導入した環境の更新) |
| 問題を調べる | [よくある問題](#よくある問題) |

## 前提条件

- Linux `amd64`（x86-64）、`arm64`（AArch64）または Linux コンテナー対応の Docker を使用します。
- ループバックの例には Docker Engine 28.0 以降が必要です。旧版では同一セグメントから localhost の公開ポートに接続できる場合があります。更新するか、別途ネットワークを隔離してください。
- Compose の例とテストには v2.24.4 以降が必要です。公開イメージは Docker 単体で使えます。
- SQLite は非公開で書き込み可能な永続ローカルストレージに置きます。NFS、SMB、同期フォルダー、複数のプロセスが書き込むボリュームは避けます。
- 外部からの接続には信頼できる証明書を持つ HTTPS リバースプロキシを使い、バックエンドへの直接接続をファイアウォールで遮断します。

公開イメージを使うか、[ソースからビルド](development.md#ソースからビルド)します。Docker でのビルドでは BuildKit が指定バージョンの Node と Go のイメージを取得します。成果物はローカルに残ります。

## 公開イメージで起動

ブラウザーと同じ端末に新規導入する例です。`serve-local` 対応のイメージを使います。ホストに合わせてアーキテクチャが選ばれます。

```sh
docker run -d --pull always \
  --name nexa-home \
  -p 127.0.0.1:8080:8080 \
  -v nexa-home-data:/data \
  ghcr.io/ame1973/nexa-home:latest \
  serve-local
```

`--pull always` で作成前にイメージを取得します。`serve-local` は既定のオリジンを `http://127.0.0.1:8080` にし、HTTP Cookie を有効にします。旧版でコマンドが認識されない場合は対応版か次節の設定を使います。ホストの公開先はループバックですが、既定ブリッジ上のコンテナーと Docker やホストの管理者も接続できます。

起動を確認します。準備中なら少し待って再実行してください。

```sh
docker exec nexa-home /nexa-home healthcheck
```

同じ端末で <http://127.0.0.1:8080/setup> を開き、手元のターミナルでトークンを確認します。

```sh
docker logs nexa-home
```

起動ログとトークンは公開しないでください。初期アカウントや初期パスワードはありません。トークンは 30 分間有効です。初期設定前に再起動すると再発行されます。

この HTTP 設定は隔離したローカル環境専用です。別の端末からは通常の `serve` と HTTPS プロキシを使い、`NEXA_PUBLIC_ORIGIN` に正確な HTTPS オリジンを設定し、`NEXA_ALLOW_HTTP_COOKIE=false` にします。バックエンドをインターネットに公開しないでください。

ポートを変えるときは公開ポートと `NEXA_PUBLIC_ORIGIN` を合わせます。`serve-local` はループバック以外のオリジンや信頼プロキシを拒否します。実行ファイルの既定はループバック待ち受けです。コンテナーは内部の各インターフェースで待ち受けるため、公開先をホストのループバックに限定します。

`nexa-home-data` は交換後も `/data` を保持します。上の例では自動再起動と停止猶予の延長を省いています。`latest` の取得だけでは稼働中のコンテナーは更新されません。変更前に[完全バックアップ](backup-and-recovery.md)を取り、固定する場合は確認済みのリリースか `image-digest.txt` の参照を使います。

**既存環境の移行**では、画像付きのエクスポートと停止時の完全バックアップを取り、旧サービスを停止します。付属 Compose の既定は `nexa-home_nexa_data` です。実際のボリュームを確認して例の名前を差し替え、同時に書き込むプロセスを一つに限定します。予期せず設定画面が出たら初期化せず、停止してマウントを調べます。

## Docker run の設定

常時稼働向けに通常の `serve` で HTTP を明示する例です。旧版でも使えます。前節と同じデータで同時起動しないでください。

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

取得と専用ブリッジの作成に成功してから起動します。既存の `nexa-home-net` を再利用する場合は接続メンバーを確認してください。設定変更はバックアップ後に[コンテナーを再作成](#docker-run-で導入した環境の更新)して反映します。

| 設定 | 目的 |
| --- | --- |
| `--pull never` | 直前に取得したイメージを使う |
| `--network nexa-home-net` | 専用ブリッジを使う。接続先は信頼するプロキシなどに限定。外向きの監視通信は制限されない |
| `--publish 127.0.0.1:8080:8080` | ホストのループバックだけに公開 |
| `NEXA_PUBLIC_ORIGIN` と `NEXA_ALLOW_HTTP_COOKIE` | ローカルのオリジンを指定し隔離環境で HTTP Cookie を許可 |
| `--volume nexa-home-data:/data` | [データを永続化](#ストレージとバインドマウント) |
| `--read-only` と `--tmpfs` | ルートを読み取り専用にし、`/tmp` に 16 MiB の一時領域を用意。データは書き込み可能 |
| `--cap-drop ALL` と `--security-opt no-new-privileges` | Linux capabilities を外し、追加権限の取得を防ぐ |
| `--pids-limit 128` と `--memory 512m` | プロセス数とメモリーを制限。変更後はインポートを確認 |
| `--restart unless-stopped` | 明示的に停止するまで自動再起動 |
| `--stop-timeout 40` | HTTP 処理の終了待ち 30 秒を確保 |
| `--log-driver json-file` と `--log-opt` | JSON ログのサイズと世代数を制限。初期設定トークンを含むため非公開で保管 |

## Docker run で導入した環境の更新

[アップグレード手順](backup-and-recovery.md#アップグレード手順)に沿って画像付きバックアップと停止時の完全アーカイブを作成し、現在のイメージと設定を記録します。`nexa-home-previous` が使用中なら別の未使用名を選びます。

```sh
docker pull ghcr.io/ame1973/nexa-home:latest &&
docker stop --time 40 nexa-home &&
docker rename nexa-home nexa-home-previous
```

取得に失敗すると旧サービスは稼働を続け、停止後の失敗では停止したままです。ローカルの簡易構成では最初の例の `--pull always` を `--pull never` に変更します。専用ネットワークを使う場合は、作成済みのネットワークで前節の `docker run` を実行します。元のボリューム、HTTPS、オリジン、プロキシ、リソース設定を引き継ぎ、遠隔利用の環境にはローカル用 HTTP 設定を使わないでください。

正常性、ログイン、設定、画像、新規エクスポートを確認し、復旧を検証するまで旧コンテナー、イメージ、外部バックアップを保管します。スキーマ更新後のロールバックでは別領域に更新前のアーカイブを復元します。

## Compose で起動

同じ確認済みリビジョンの [compose.yaml](../../compose.yaml) と [.env.example](../../.env.example) を空のディレクトリに保存します。

```sh
cp .env.example .env
docker compose up --detach --wait
docker compose exec -T nexa-home /nexa-home healthcheck
```

隔離された同じ端末で <http://127.0.0.1:8080/setup> を開き、トークンを確認します。

```sh
docker compose logs nexa-home
```

ログは公開しないでください。遠隔利用には [HTTPS](#https-とプロキシの信頼設定)、正確な `NEXA_PUBLIC_ORIGIN` と `NEXA_ALLOW_HTTP_COOKIE=false` が必要です。

既定の `ghcr.io/ame1973/nexa-home:latest` はホストの CPU に合わせて選ばれます。`pull_policy: always` は `up` のたびに取得します。バージョンを固定するには `.env` の `NEXA_IMAGE` にリリースか `image-digest.txt` の完全な参照を指定します。フォークでは独自の GHCR 名前空間を使えます。シェル変数が優先です。

両方の Compose はプロジェクト `nexa-home`、ボリューム `nexa-home_nexa_data` と同じ実行権限、監視、リソース制限を使います。切り替え時にバックアップと停止を行い、名前を維持してください。通常の更新で `docker compose down --volumes` は使わず、`.env` は Git の対象外にします。

## リリースの取得と検証

[GitHub Releases](https://github.com/ame1973/nexa-home/releases) から Linux amd64 用と arm64 用のアーカイブ、`SHA256SUMS`、`image-digest.txt` の 4 点を空のディレクトリに保存します。各アーカイブには実行ファイルとライセンスが入っています。`VERSION` とアーキテクチャを指定して検証、展開します。

```sh
VERSION=REPLACE_WITH_RELEASE_VERSION
ARCH=amd64
sha256sum --check SHA256SUMS
mkdir "nexa-home_${VERSION}_${ARCH}"
tar -xzf "nexa-home_${VERSION}_linux_${ARCH}.tar.gz" \
  -C "nexa-home_${VERSION}_${ARCH}"
"./nexa-home_${VERSION}_${ARCH}/nexa-home" version
```

AArch64 は `ARCH=arm64` です。チェックサムは破損検出用です。配布元はリポジトリと HTTPS オリジンで確認し、[実行前の設定](#ネイティブ実行ファイル)を行います。

ソース版 Compose で公開イメージを使う場合、`deploy/.env` の `NEXA_IMAGE` にバージョンか正確なダイジェストを設定します。

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml pull
docker compose --env-file deploy/.env -f deploy/compose.yaml \
  up --detach --no-build --pull always --wait
```

非公開パッケージにはレジストリの権限が必要です。認証情報は Compose、URL、公開ログに含めないでください。

## Docker Compose

リポジトリのルートで実行します。

```sh
cp deploy/.env.example deploy/.env
```

本番では `deploy/.env` に実際の HTTPS オリジンを設定します。

```dotenv
NEXA_IMAGE=nexa-home:local
NEXA_HOST_BIND=127.0.0.1
NEXA_HOST_PORT=8080
NEXA_PUBLIC_ORIGIN=https://home.example.com
NEXA_TRUSTED_PROXY_CIDRS=
NEXA_ALLOW_HTTP_COOKIE=false
NEXA_LOG_LEVEL=info
```

`home.example.com` を自分のドメインに置き換えます。信頼するプロキシが空なら直接の接続元を使います。構成を確認できた場合のみ、実際の接続元に限定した CIDR を指定します。

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml up --detach --build --wait
docker compose --env-file deploy/.env -f deploy/compose.yaml ps
docker compose --env-file deploy/.env -f deploy/compose.yaml exec -T nexa-home /nexa-home healthcheck
```

通常の更新ではプロジェクト名を維持します。`--project-name` を変えるとストレージも変わります。初期設定が再表示されたらマウントを確認してください。

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml logs nexa-home
```

起動ログを公開せず、HTTPS の `/setup` で 30 分以内に管理者を作成してログインします。

scratch イメージは `10001:10001` で動作し、専用の `/data` を使います。ルートは読み取り専用で、権限の追加を禁止し、シェル、Node、コンパイラー、パッケージ管理ツールを含みません。`/tmp` は 16 MiB の noexec/nosuid/nodev tmpfs です。Compose ではメモリー 512 MiB、128 PID、ログ上限、停止猶予 40 秒を設定しています。変更後は取り込みと正常終了を確認します。

Go ビルダーの CA バンドルで公開証明書を検証します。独自 CA を使う監視先には、コンテナーから読める**公開 CA 証明書**だけを追加します。秘密鍵をマウントしたり TLS 検証を無効化したりしないでください。

```yaml
services:
  nexa-home:
    volumes:
      - type: bind
        source: ./my-service-ca.crt
        target: /etc/ssl/certs/private-service-ca.crt
        read_only: true
```

Docker ソケット、特権モード、ホストネットワーク、無関係なマウントは避けます。保守には `healthcheck`、`doctor` とバックアップ画面を使います。

## Docker のサービス監視

`/nexa-home healthcheck` は Nexa Home 自身の `/readyz` を確認します。サービス監視もコンテナー内から実行するため、`localhost` と `127.0.0.1` はそのコンテナーを指します。ブラウザーで開けても「管理 → 状態の概要」でタイムアウトする場合は、コンテナーからの経路を調べます。

同じ Docker ホスト上にある別の Compose プロジェクトや Portainer スタックは内部ブリッジで接続できます。参加者は Nexa のバックエンドを含む互いの待ち受けポートに到達できます。信頼範囲ごとに分け、プロキシ用ネットワークは非公開に保ちます。既に接続できる場合はこの設定を省略します。

ホストで一度だけ実行します。Portainer では **Networks → Add network** で bridge と internal を選択します。

```sh
docker network create --driver bridge --internal nexa-monitor
```

Nexa Home 側に次の設定を統合します。明示すると暗黙の `default` が外れるので、既存のネットワークも記載してください。内部ブリッジには外向きの既定経路がありません。

```yaml
services:
  nexa-home:
    networks: [default, nexa-monitor]

networks:
  nexa-monitor:
    external: true
```

監視先で `app` を実際のサービス名に置き換え、一意のエイリアスを付けます。

```yaml
services:
  app:
    networks:
      default: {}
      nexa-monitor:
        aliases: [photos-health]

networks:
  nexa-monitor:
    external: true
```

両方を適用して `docker network inspect nexa-monitor` で確認します。稼働中のコンテナーで試す場合は実名に置き換えます。手動接続は再作成時に失われるので両スタックのファイルにも反映します。

```sh
docker network connect nexa-monitor nexa-home
docker network connect --alias photos-health nexa-monitor photos-app
```

ポートが `19000:9000` なら、ブラウザー用は `http://nas.example:19000/` のまま、監視先にはコンテナー内で提供する `http://photos-health:9000/health` を指定します。保存後に時刻と HTTP 状態を確認します。DNS エラーならネットワークと別名、タイムアウトなら待ち受け先、内部ポート、ファイアウォールを確認します。認証なしの GET に 5 秒以内に 2xx を返すパスが必要です。ログインへの 302 は障害扱いです。

## 障害通知

対応版では両 Compose の環境ファイルで `NEXA_NOTIFICATION_WEBHOOK` に信頼できる HTTPS URL を設定し、コンテナーを再作成します。実行ファイルは再起動します。空なら無効です。隔離した信頼ネットワークで HTTP を使う場合だけ `NEXA_NOTIFICATION_ALLOW_HTTP=true` を指定します。Cookie 設定とは独立しています。

URL にトークンを含む場合は認証情報として保護します。`.env` は非公開とし、`$` を含む値は一重引用符で囲みます。Docker 管理者や展開後の設定から値が見えます。データベース、公開 API、ポータブルバックアップには含まれませんが、受信側とプロキシがパスやクエリを記録する場合があります。ログを制限し、診断情報や画像に残さないでください。認証ヘッダーが必要な場合は別途信頼できるアダプターを使います。

監視を有効にし、「管理 → 通知」で状態を確認してテストを送ります。受信先には非表示のサービスも含め名前と ID が届きます。送信先は Webhook のみです。外向きの通信を制限してください。

- 障害と復旧の確定に必要な連続回数は `NEXA_NOTIFICATION_FAILURE_THRESHOLD` と `NEXA_NOTIFICATION_RECOVERY_THRESHOLD` で指定します。各 1～10、既定 1、全サービス共通です。環境変更後に再作成または再起動します。
- 復旧判定は障害確定後に開始します。2 回なら最低もう 1 間隔を要し、待ち行列による遅延もあります。反対の結果、監視再開、設定置換、長い欠測で連続回数がリセットされます。確定状態はメモリー上にあり、再起動後も続く障害は再通知されることがあります。
- ホームと履歴は個々のチェックを表示します。確定と配信結果は別です。しきい値はポータブルバックアップに含まれません。

POST する JSON の例です。

```json
{
  "event": "down",
  "serviceId": "00000000-0000-4000-8000-000000000001",
  "serviceName": "Example service",
  "reason": "http",
  "httpStatus": 503,
  "occurredAt": "2026-01-01T00:00:00Z"
}
```

`event` は `down`、`recovered`、`test` です。テスト時のサービス情報、原因、HTTP 状態は null です。原因は `http`、`timeout`、`dns`、`tls`、`network` のいずれかで、復旧時はありません。HTTP 状態は null の場合があります。監視 URL、応答本文、Cookie、Authorization、Referer は送りません。別形式にはアダプターが必要です。

1 ワーカーで毎秒最大 1 件、タイムアウト 5 秒、TLS 検証あり、リダイレクト、プロキシ、再試行なしです。処理中の 1 件に加え 128 件を待機でき、超過分は破棄して計数します。再起動でキューと配信状態は失われ、設定変更後も待機中の通知が届く場合があります。テストは 30 秒に 1 回までです。直近の結果は全イベントが対象です。2xx で確認できるのは受信側の応答までなので、重要な通知は受信側も監視します。

## 隔離環境での HTTP

ループバックテストでは環境ファイルを次のように設定します。

```dotenv
NEXA_HOST_BIND=127.0.0.1
NEXA_HOST_PORT=8080
NEXA_PUBLIC_ORIGIN=http://127.0.0.1:8080
NEXA_TRUSTED_PROXY_CIDRS=
NEXA_ALLOW_HTTP_COOKIE=true
```

同じ `up` で再作成し <http://127.0.0.1:8080> を開きます。別端末から NAS のループバックには届きません。隔離した LAN では NAS の実際の LAN アドレスと `http://NAS-LAN-IP:port` を合わせ、接続元をその LAN に限定します。**HTTP 設定をインターネットに公開しないでください。** 証明書エラーは証明書か信頼 CA を修正します。

## HTTPS とプロキシの信頼設定

[NGINX 設定例](../../deploy/nginx.conf.example)を既存の `http {}` 内に置き、証明書、鍵、ホスト名、バックエンドのポートを調整します。プロキシで TLS を終端し、内部は HTTP で接続します。

- パスとポートを含む元のホストを維持し、単一の入口で転送元履歴を上書きします。
- 16 MiB の本文と 5 分のインポート応答を許可し、共有キャッシュと本文や応答のディスクバッファーを無効にします。アプリの上限も適用されます。
- CSP などのヘッダーを維持します。HSTS は HTTPS を継続するホストに限り、プリロードや他のサブドメインを含めません。

HTTPS への転送と証明書更新はプロキシ側で設定します。公開先は `/` です。独自の SPA フォールバック、`/assets/` エイリアス、共有 API キャッシュ、広い CORS、スクリプトの `unsafe-inline` は追加しないでください。

`NEXA_PUBLIC_ORIGIN` には転送ヘッダーに依存せずブラウザーの正確なオリジンを設定します。Docker 経由では接続元がブリッジゲートウェイになる場合があります。実際のプロキシのアドレスか専用ネットワークだけを信頼し、不明なら空にします。

## 端末にインストール

HTTPS で開いてページ下部の「アプリをインストール」かブラウザーのメニューを使います。iPhone／iPad では Safari の「共有 → ホーム画面に追加」です。対応状況はブラウザーとバージョンにより異なります。ループバックで使える場合もあります。ショートカットは通常の認証と接続を必要とし、Service Worker やオフラインキャッシュはありません。

## ストレージとバインドマウント

名前付きボリュームは `10001:10001`、`0700` を継承し、DB とロックは `0600` で作成されます。NAS でバインドマウントが必要な場合は同じ権限で専用の新規ディレクトリを用意します。共有ディレクトリの所有権を再帰的に変更しないでください。

```yaml
services:
  nexa-home:
    volumes:
      - type: bind
        source: /absolute/private/path/nexa-data
        target: /data
        bind:
          create_host_path: false
```

存在しないパスは root 所有の `0755` で自動作成せずエラーにします。既存ファイルはバックアップと停止後に保護します。シンボリックリンクや同一 `/data` に対するアプリと `doctor` の同時実行は避けます。

## ネイティブ実行ファイル

専用データ領域を所有する一般ユーザーで起動します。SPA を内蔵して SQLite 接続を一つ使います。[ソースからのビルド](development.md#ソースからビルド)も可能です。

### ローカルで実行

リポジトリのルートから実行します。配布版では `./bin/nexa-home` を展開先に置き換えます。

```sh
NEXA_LISTEN=127.0.0.1:8080 \
NEXA_DATA_DIR="$PWD/data" \
NEXA_PUBLIC_ORIGIN=http://127.0.0.1:8080 \
NEXA_ALLOW_HTTP_COOKIE=true \
./bin/nexa-home
```

<http://127.0.0.1:8080/setup> を開き、起動ログのトークンを 30 分以内に入力し、ユーザー名と固有の 12～128 文字のパスワードを設定してログインします。HTTP Cookie は隔離した環境のみで使います。遠隔接続は HTTPS、正確なオリジン、`NEXA_ALLOW_HTTP_COOKIE=false` で設定します。

トークンは `error` レベルでもローカル起動時にのみ表示されます。初期化前の再起動で再発行され、初期化後は発行されません。SIGTERM か Ctrl+C で HTTP 処理の終了を待ち、保留中のインポートとストレージを閉じてロックを解放します。

### 設定

| 変数 | 既定値 | 内容 |
| --- | --- | --- |
| `NEXA_LISTEN` | `0.0.0.0:8080` | HTTP 待ち受け先。ポート 1～65535 |
| `NEXA_DATA_DIR` | `/data` | 非公開の永続ローカル領域の絶対パス |
| `NEXA_PUBLIC_ORIGIN` | 未設定 | `https://home.example.com` など。信頼プロキシ使用時は必須 |
| `NEXA_TRUSTED_PROXY_CIDRS` | 空 | 実際のプロキシの CIDR をカンマで区切る |
| `NEXA_ALLOW_HTTP_COOKIE` | `false` | 隔離環境で HTTP Cookie を許可 |
| `NEXA_NOTIFICATION_WEBHOOK` | 空 | 信頼する HTTPS URL。秘密情報として扱う |
| `NEXA_NOTIFICATION_ALLOW_HTTP` | `false` | 隔離ネットワークで HTTP 通知を許可 |
| `NEXA_HEALTH_CONCURRENCY` | `16` | 定期監視の同時実行数 1～64。手動テストは別枠で同時 4 件まで。デバッグログに待ち時間と所要時間を記録 |
| `NEXA_LAN_CIDRS` | — | ログイン時に LAN を選ぶ CIDR（カンマ区切り） |
| `NEXA_NOTIFICATION_NTFY` | — | 信頼できる ntfy トピック URL |
| `NEXA_NOTIFICATION_DISCORD` | — | Discord Webhook URL |
| `NEXA_BACKUP_SCHEDULE` | — | ポータブルバックアップの周期 |
| `NEXA_BACKUP_KEEP` | `7` | 周期別の保持件数（1～100） |
| `NEXA_BACKUP_DIR` | `/data/backups` | コンテナ内の絶対パス |
| `NEXA_NOTIFICATION_FAILURE_THRESHOLD` | `1` | 障害確定の連続失敗回数 1～10 |
| `NEXA_NOTIFICATION_RECOVERY_THRESHOLD` | `1` | 復旧確定の連続成功回数 1～10 |
| `NEXA_LOG_LEVEL` | `info` | `debug`、`info`、`warn`、`error` |
| `TZ` | ホスト設定 | ログ時刻は常に UTC |

定期バックアップは初期状態では無効です。`NEXA_BACKUP_SCHEDULE` は `daily`（毎日）、`weekly`（月曜）、`monthly`（月初）から選びます。起動時と 10 分ごとに確認し、初期設定後に UTC の各期間につき 1 件作成します。画像を含むデータのインポート検証と書き込み後の照合を行います。ハードリンクが使える書き込み可能なボリューム内の専用ディレクトリ（0700）を指定してください。ファイルは暗号化されません。`nexa-auto-<period>-YYYYMMDD.json` はこのインスタンス専用です。別ホストにもコピーし、完全復旧用に停止時のアーカイブを残してください。管理画面で周期と状態を確認できます。連続失敗の初回に `backup_failed` を送ります。

設定した全送信先にテストや非表示サービスのイベントも届きます。非公開の ntfy トピックを使い、Webhook URL を保護してください。いずれかの失敗で全体が失敗表示になります。自動リンク選択は信頼済みプロキシ処理後の IP を使い、範囲外では WAN、代替 URL がない場合はメイン URL を開きます。

オリジンにパスやクエリは含めません。転送元 IP は設定した信頼区間のみを採用します。全アドレスの信頼は拒否され、任意の CORS 設定もできません。

### データの所有権

ディレクトリは実行ユーザー所有の `0700`、DB とロックは `0600` にします。グループや他ユーザーに開かれたパス、シンボリックリンク、複数リンクのロックファイルは拒否されます。

`nexa.db` と WAL、共有メモリー、検証済み画像の `assets/`、排他制御の `.nexa.lock` が入ります。ローカル領域を使い、アプリか保守コマンドの一方だけを実行します。ロックは終了時に解除されるのでファイルを削除しないでください。

### 正常性と保守

```sh
NEXA_LISTEN=127.0.0.1:8080 ./bin/nexa-home healthcheck
```

`/healthz` はプロセス、`/readyz` は DB の準備状態を返します。設定やトークンは返しません。`healthcheck` はローカルでタイムアウト 3 秒、プロキシや転送なしで確認します。登録サービスの監視とは独立しています。

データ検査の前にサーバーを停止します。

```sh
NEXA_DATA_DIR="$PWD/data" ./bin/nexa-home doctor
```

`doctor` はスキーマ、SQLite 整合性、外部キー、アイコンと背景のハッシュ、メタデータ、画像を検証します。初期化や管理者作成、孤立ファイルの削除は行いません。

## 検証とトラブルシューティング

### よくある問題

- **設定画面が再表示される**場合は旧ボリュームを保管し、停止してプロジェクト名とマウント先を確認します。
- **所有権エラー**では停止後に UID と権限を確認します。`chmod 777` やロック削除は避けます。
- **ログインが続かない**場合は HTTPS、オリジン、Cookie を確認します。
- **更新時の 403** は公開オリジン、ルートへの転送、セッション、CSRF、端末時刻を確認します。
- **異常や未知のスキーマ**ではログを非公開で確認し、停止して `doctor` を実行します。DB を上書きしないでください。
- **Trivy の失敗**では JSON レポートを保存して検出内容を調べます。旧 OpenPGP 例外は終了し、[現行ポリシー](../../SECURITY.ja.md)に除外はありません。

### コンテナーの検証

```sh
# Build only the host's native architecture for the publication-format tests.
docker buildx build --load --output type=docker,oci-mediatypes=true \
  --provenance=false --file deploy/Dockerfile --tag nexa-home:local .
NEXA_TEST_IMAGE=nexa-home:local npm run test:container
NEXA_TEST_IMAGE=nexa-home:local npm run scan:image
```

[package.json](../../package.json) 指定の Node.js、固定依存関係、Docker／Compose、tar、OpenSSL が必要です。テスト専用の隔離環境で初期設定、ログイン、画像、カタログ、復元、コンテナー交換、停止時バックアップから別領域への復旧、権限、監視、セッション、`doctor` を確認します。認証情報はメモリー内だけで扱い、独自 CA で HTTPS を検証し、終了時に専用リソースを片付けます。

別のテストでは固定版 registry と Buildx を使い、ローカルレジストリで保存、読み込み、プッシュ、OCI 注釈と `latest` の更新を確認します。ヘルパーにデーモンソケットは渡しません。

両アーキテクチャのインデックスをローカルに作成します。

```sh
docker buildx build --platform linux/amd64,linux/arm64 --load \
  --output type=docker,oci-mediatypes=true --provenance=false \
  --file deploy/Dockerfile --tag nexa-home:local .
```

OCI 形式の往復検証と複数プラットフォームの `--load` には containerd イメージストアが必要です。CI では有効です。通常の単一プラットフォーム向けビルドには従来のストレージも使えます。ARM64 対応エンジンで `NEXA_TEST_IMAGE=nexa-home:local NEXA_TEST_PLATFORM=linux/arm64 npm run test:container` を実行します。任意の `NEXA_TEST_QEMU=/absolute/path/to/qemu-aarch64` は外部のインタープリターを読み取り専用でマウントし、テストとヘルスチェックの前に付けます。特権モードや binfmt 登録は不要です。CI の実行結果は amd64 と arm64 の両方を確認してください。

データパス、イメージ、スキーマの変更前に[復旧手順](backup-and-recovery.md)を確認します。保守目的で Docker 全体の prune は実行しないでください。
