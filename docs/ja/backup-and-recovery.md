# バックアップ、アップグレードと復旧

[English](../backup-and-recovery.md) | [繁體中文](../zh-Hant/backup-and-recovery.md) | [简体中文](../zh-Hans/backup-and-recovery.md) | **日本語**

[設定の出力](#ポータブル形式の出力と復元) · [完全保存](#停止中の-docker-データを保存) · [Docker run](#docker-run-の復旧) · [Compose](#compose-の復旧) · [更新](#アップグレード手順) · [ロールバック](#ロールバック) · [パスワード紛失](#認証情報の紛失とインシデント対応)

暗号化したコピーをデータディレクトリの外に置き、さらに NAS の外にも保管します。保存期間を決め、別のストレージで定期的に復元を試してください。

## バックアップの種類

| 種類 | 内容 | 認証とセッション | 用途 |
| --- | --- | --- | --- |
| 画像付きポータブル JSON | サービス、カテゴリー、タグ、外観、アイコン、共通背景 | 復元先の管理者、セッション、監査、レート制限を維持 | 設定の復旧、新しい管理者への移行 |
| 停止時の完全アーカイブ | SQLite、WAL、共有メモリー、画像、ロックファイル | パスワードとセッションのダイジェスト、監査、レート制限を含む | 対応するソフトウェアと所有権で環境全体を復旧 |

Compose 環境、プロキシ設定、TLS 鍵は別途保護し、イメージやソースのバージョンを記録します。バックアップは自動暗号化されません。非公開の名前や URL を含むため、公開 Issue に添付しないでください。

## ポータブル形式の出力と復元

1. ログインして「管理 → バックアップ」を開きます。
2. 「アイコンとサイトの背景画像を含める」を有効にして出力します。参照先の画像が欠けた設定は復元できません。
3. UTF-8 JSON を保護し、アプリや NAS の外にコピーします。

### 検証と復元

> [!WARNING]
> 信頼できるファイルだけを復元してください。バージョン 3 または 4 の復元後は非表示サービスを含め、有効な監視が再開します。確定前に[接続先とネットワーク](../../SECURITY.ja.md#コンテンツとネットワークの境界)を確認してください。検証中は接続しません。

1. 復旧テストでは別領域に新しい環境を作り、初期設定した管理者でログインします。
2. JSON を検証し、件数、現在と復元後の公開範囲、すべての監視先、設定変更の警告を確認します。置換を承認し、一度だけ実行します。
3. リンク、お気に入り、順番、カテゴリー、タグ、外観、公開範囲、画像を確認します。ログイン中の管理者は LAN／WAN を選べます。代替リンクがなければメイン URL が開きます。自動選択用のネットワーク設定はバックアップに含まれません。

検証では設定は変わりません。現在の公開範囲は検証時点の値で、復元後はバックアップの値になります。管理者用の接続先一覧は非公開です。検証トークンはセッションに紐づき、有効期間は 5 分、失敗時も消費されます。再試行時には再検証します。

一意の UUIDv4 と位置は維持され、時刻とリビジョンが更新されます。設定の下書きが競合したら明示的に再読み込みします。訪問者を受け入れる前に実際の公開範囲を確認してください。

### 出力のリマインダーと上限

対応版の「管理 → ダッシュボード」と「バックアップ」は、このブラウザーで画像付き出力のダウンロードを開始した時刻を記録し、30 日後に再出力を促します。画像なしの出力では更新されません。記録はブラウザーごとに独立し、データ消去で失われます。保存不可、破損、未来の日時なら不明になります。完了、復元可能性、暗号化、外部保管、完全アーカイブは別途確認してください。

「管理 → バックアップ」の使用量は全画像を含む出力の推定時点の値で、90% から警告します。他のセッションによる変更もあるため、書き込み時に再確認されます。

| 項目 | 上限 |
| --- | --- |
| 完全な設定 | 画像を base64 化した後で 16 MiB |
| サービス、カテゴリー、タグ | 各 5,000 件 |
| アイコン | 1,024 個、各 1 MiB |
| 共通背景 | 4 MiB、各辺 4,096 ピクセル、合計 8,847,360 ピクセル |
| 位置 | 0～2,147,483,647 |

超過時は `409 LIMIT_EXCEEDED` で変更全体が取り消されます。画像不足、不正な内容、非対応バージョンの場合は信頼できる元データから修復してください。破損した JSON を再変換すると重複キーが隠れるおそれがあります。

### バージョンと外観

現在の形式 4 は監視設定、共通の配色、レイアウト、背景、トークン、CSS を含みます。ブラウザー設定、個人の背景、テーマライブラリ、監視結果は対象外です。通知の一時停止は対象外で、復元時に解除されます。停止中の完全アーカイブには含まれます。形式 1～3 も読み込めます。1 と 2 は監視が無効で、1 に外観拡張がなければ Future Glass と CSS なしになります。旧テーマのレイアウトは引き継がれます。形式番号を書き換えて旧版に読み込ませないでください。

CSS は CSP が有効でも操作を隠す可能性があります。内容を確認し、問題があれば `/?appearance=safe` で[外観を復旧](themes.md#表示を復旧する)します。保存内容と認証は維持されます。

## 停止中の Docker データを保存

**稼働中の `nexa.db` だけをコピーしたり、WAL を省いたりしないでください。** 稼働中は JSON を出力し、完全保存時は停止してディレクトリ全体をコピーします。停止でカーネルのロックが外れるため、ロックファイルは残します。

POSIX シェルと `sha256sum`（GNU coreutils）が必要です。名前を変更した場合は `nexa-home` を実際のコンテナー名に置き換えます。

```sh
set -eu
umask 077
backup_dir=$(mktemp -d "$HOME/nexa-backup.XXXXXXXX")
docker stop --time 40 nexa-home
test "$(docker inspect --format '{{.State.ExitCode}}' nexa-home)" = 0
docker inspect --format '{{.Image}}' nexa-home > "$backup_dir/image-id.txt"
docker cp --archive nexa-home:/data/. - > "$backup_dir/data.tar"
(cd "$backup_dir" && sha256sum data.tar image-id.txt > data.tar.sha256)
docker start nexa-home
printf 'Private backup directory: %s\n' "$backup_dir"
```

停止猶予は 40 秒です。再起動は非同期なので準備完了を確認してください。記録したイメージ ID だけでは消失したイメージを取得できません。レジストリのダイジェストまたはイメージのアーカイブも保管します。

Compose ではリポジトリのルートで実行します。`c` はこのシェル用の関数です。

```sh
set -eu
c() { docker compose --env-file deploy/.env -f deploy/compose.yaml "$@"; }
umask 077
backup_dir=$(mktemp -d "$HOME/nexa-backup.XXXXXXXX")
c stop nexa-home
container=$(c ps --all --quiet nexa-home)
test -n "$container"
docker cp --archive "${container}:/data/." - > "$backup_dir/data.tar"
(cd "$backup_dir" && sha256sum data.tar > data.tar.sha256)
c up --detach --no-build --pull never --wait
printf 'Private backup directory: %s\n' "$backup_dir"
```

ストリームは数値の所有者と権限を保持します。保管先を `0700`、ファイルを `0600` とし、外部コピーを暗号化します。チェックサムは可能なら別保管します。両方を書き換えられる場合は真正性を保証できません。

途中で失敗すると停止したままの場合があります。原因を調べてから再起動し、同じデータの二重利用や一括削除は避けます。

ネイティブ版も正常終了後に所有者として権限を保ち全体を保存します。Docker と所有者が変わる移行には JSON が適しています。元の UID が残る場合も全員に書き込み権限を与えないでください。

## 別のストレージに復元

元のボリュームとアーカイブは保管し、記録した互換バージョンを使います。旧版は未知の新しいスキーマを拒否します。

### Docker run の復旧

`backup_dir` に上で作成したバックアップの絶対パスを指定します。両チェックサムと記録したローカルイメージ ID を確認します。イメージがなければ保管したダイジェストやアーカイブから取得し ID を照合します。新規ボリュームと停止状態の `doctor` コンテナーを用意します。

```sh
set -eu
backup_dir=/absolute/private/backup-directory
(cd "$backup_dir" && sha256sum -c data.tar.sha256)
IFS= read -r image < "$backup_dir/image-id.txt"
case "$image" in sha256:*) ;; *) printf 'Invalid recorded image ID.\n' >&2; exit 1 ;; esac
docker image inspect "$image" >/dev/null
recovery_volume="nexa-recovery-$(date -u +%Y%m%d%H%M%S)-$$"
recovery_doctor="${recovery_volume}-doctor"
if docker volume inspect "$recovery_volume" >/dev/null 2>&1; then
  printf 'Recovery volume already exists; choose a new name.\n' >&2
  exit 1
fi
docker create --pull never --name "$recovery_doctor" --network none \
  --volume "$recovery_volume:/data" "$image" doctor
docker cp --archive - "$recovery_doctor:/data" < "$backup_dir/data.tar"
docker start --attach "$recovery_doctor"
```

検査が成功したら、専用ブリッジと未使用のループバックポートで起動します。参加コンテナーと管理者は直接接続できます。通知の一時停止が期限切れの場合、再検査と通知が早まることがあります。監視も再開するので、事前に対象と通信制限を確認します。

```sh
docker network create "${recovery_volume}-net" &&
docker run --pull never --detach --name "${recovery_volume}-app" \
  --network "${recovery_volume}-net" \
  --publish 127.0.0.1:18081:8080 \
  --env NEXA_PUBLIC_ORIGIN=http://127.0.0.1:18081 \
  --env NEXA_ALLOW_HTTP_COOKIE=true \
  --volume "$recovery_volume:/data" \
  --read-only --tmpfs /tmp:rw,size=16m,noexec,nosuid,nodev,mode=1777 \
  --cap-drop ALL --security-opt no-new-privileges \
  --pids-limit 128 --memory 512m --stop-timeout 40 \
  --log-driver json-file --log-opt max-size=10m --log-opt max-file=3 \
  "$image"
```

同じ端末で <http://127.0.0.1:18081> を開き、**保存時の管理者**でログインします。カタログ、設定、画像、再出力、更新操作を確認します。初期トークンの再発行は異常です。本番移行時は双方を止め、HTTPS、オリジン、Cookie を本番用に戻します。旧ボリュームを残し、検証と別のバックアップが完了するまで復旧用のリソースも保持します。

### Compose の復旧

1. バックアップのディレクトリでチェックサムを検証します。

   ```sh
   cd /absolute/private/backup-directory
   sha256sum -c data.tar.sha256
   ```

2. リポジトリに戻り、環境ファイルを Git 対象外の `deploy/.env.recovery` にコピーします。ループバック、空きポート `18081`、`http://127.0.0.1:18081`、信頼プロキシなし、ローカル HTTP Cookie 許可、互換ローカルイメージを指定します。インターネットには公開しません。
3. 未使用のプロジェクト名を選び、既存コンテナーとボリュームがないことを確認し、以降も同じ名前を使います。

   ```sh
   set -eu
   recovery_project="nexa-recovery-$(date -u +%Y%m%d%H%M%S)-$$"
   existing_containers=$(docker ps -aq --filter "label=com.docker.compose.project=$recovery_project")
   existing_volumes=$(docker volume ls -q --filter "label=com.docker.compose.project=$recovery_project")
   test -z "$existing_containers"
   test -z "$existing_volumes"
   r() { docker compose --project-name "$recovery_project" --env-file deploy/.env.recovery -f deploy/compose.yaml "$@"; }
   r create --no-build --pull never nexa-home
   target=$(r ps --all --quiet nexa-home)
   test -n "$target"
   ```

4. `backup_dir` に検証済みの絶対パスを設定し、新規の停止中コンテナーとボリュームにのみ復元します。

   ```sh
   docker cp --archive - "${target}:/data" < "$backup_dir/data.tar"
   r run --rm --no-deps nexa-home doctor
   r up --detach --no-build --pull never --wait
   ```

5. 保存時の管理者でログインし、初期設定済みでセッションも保持されていること、アイコン、一覧、順番、公開範囲、設定、出力、更新操作を確認します。`doctor` はスキーマ、整合性、外部キーと画像を検査します。認証情報の変更や孤立ファイルの削除は行いません。
6. 復旧用と本番の両方を停止します。本番の HTTPS、オリジン、Cookie を戻し、新規本番ボリュームに停止時コピーを取るか検証済みボリュームに切り替えます。旧ボリュームを保持し、対応関係を非公開で記録します。

検証済みのボリュームを `external` にして本番 Compose の削除対象から外せます。

```yaml
services:
  nexa-home:
    volumes:
      - recovered_data:/data
volumes:
  recovered_data:
    external: true
    name: REPLACE_WITH_THE_VERIFIED_RECOVERY_VOLUME_NAME
```

上書き設定は `.local/` に保管し、毎回指定します。本番利用中は復旧用プロジェクトとボリュームを保持し、両方で `down --volumes` を避けます。片付けは独立したバックアップと本番を検証後、個々の対象を確認して行います。

## アップグレード手順

1. リリースノート、アーキテクチャ、スキーマ変更を確認し、検証済みのイメージまたはソースに固定します。
2. 画像付き JSON と停止時の完全アーカイブを作り、旧バージョンと設定を記録します。
3. 新しい配布物を検証するかビルドし、ボリューム、プロジェクト名、オリジン、信頼設定、所有権を維持します。
4. 一つだけ起動します。排他ロック下でスキーマを検査し、移行前のスナップショットを作ります。
5. 起動状態、バージョン、非公開ログ、ログイン、公開範囲、画像、再出力、停止と再起動後のデータとセッションを確認します。
6. 動作確認が完了するまで旧バックアップとイメージを保持します。

### ロールバック

新バージョンを停止します。スキーマが進んだ場合は、旧イメージで**更新前の完全アーカイブ**を別領域に復元して検証し、双方を止めてマウントを切り替えます。`user_version` や初期マイグレーションの改変、DB だけの置換は避けます。

### 移行とスナップショット

スキーマ 1～7 から 8 に更新する前に非公開のスナップショットをディスクに同期します。旧版では移行先の番号も異なります。

| 元の版 | 最初の移行 | ファイル |
| --- | --- | --- |
| 1 | `002_themes.sql` テーマ | `nexa.pre-migration-v1-to-v8.db` |
| 2 | `003_service_health.sql` 監視 | `nexa.pre-migration-v2-to-v8.db` |
| 3 | `004_appearance.sql` 外観 | `nexa.pre-migration-v3-to-v8.db` |
| 4 | `005_health_history.sql` 履歴 | `nexa.pre-migration-v4-to-v8.db` |
| 5 | `006_service_order.sql` 並び順の索引 | `nexa.pre-migration-v5-to-v8.db` |
| 6 | `007_notification_maintenance.sql` 通知の一時停止を追加し、安定版と開発版のスキーマ 6 を統合 | `nexa.pre-migration-v6-to-v8.db` |
| 7 | `008_health_metrics.sql` 時間別の監視集計を追加 | `nexa.pre-migration-v7-to-v8.db` |

スナップショットにはコミット済み WAL と認証状態を含みます。画像を含む完全アーカイブも別途保管します。移行前に同名のファイルがあると起動が止まります。停止して原因を確認し、該当ファイルを安全な場所へ移してから再試行します。唯一の復旧用コピーは残してください。新規導入時と移行後の再起動時には作成されません。`doctor` は読み取り専用です。起動時には不正または新しすぎるスキーマをジャーナル変更前に拒否します。

## 認証情報の紛失とインシデント対応

パスワードを失ったら旧環境を保管し、新しい非公開領域で管理者を作成して最新の**ポータブル JSON** を復元します。完全アーカイブでは元のパスワードも復元されます。メールや未認証のリセット機能はありません。JSON がない場合はデータを残して信頼できる保守担当者にオフラインで相談してください。

侵害が疑われる場合は接続を隔離し、停止時の調査用コピーと非公開ログを確保します。クリーンな環境と信頼できるバックアップを使い、パスワードを変更して全セッションを失効させます。再公開前に URL、公開範囲、画像、プロキシを確認し、漏えいした他サービスの認証情報も変更します。

破損時はオフラインで検査し、正常なコピーを別領域に戻します。権限、ロック、スキーマ、TLS 検証を緩めず、唯一のバックアップを残します。
