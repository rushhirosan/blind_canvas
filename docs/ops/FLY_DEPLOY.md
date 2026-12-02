# Fly.io デプロイ手順（Voice Canvas）

目的: HTTPS 同一オリジンでフロント＋中継を公開し、マイクと WebSocket を検証する。  
**実際の `fly deploy` / secrets 投入 / 課金は所有者の明示許可後のみ。**

前提: [Dockerfile](../../Dockerfile)、ルートの [fly.toml](../../fly.toml)、Fly CLI（`fly`）、ログイン済み。

## 1. アプリ作成（初回のみ）

```bash
# 名前が埋まっていたら別名に変更し、fly.toml の app も合わせる
# voice-canvas は Fly 全体で使用済み。確保済み（2026-12-03）: voice-canvas-app
fly apps create voice-canvas-app --org personal
```

公開 URL: https://voice-canvas-app.fly.dev/

## 2. 環境変数（必須）

公開 Origin はアプリ名に合わせる（例: `https://voice-canvas-app.fly.dev`）。末尾スラッシュなし。

### A. まず mock（テキスト入力・課金なし）で疎通

```bash
fly secrets set \
  SPEECH_PROVIDER=mock \
  TRUST_PROXY=1 \
  ALLOWED_ORIGINS=https://voice-canvas-app.fly.dev
```

Dockerfile 側の `STATIC_DIR=/app/static` はそのまま使う。キーは不要。

### B. AmiVoice 音声（許可後・課金対象）

キーをチャットや Git に貼らない。ローカルの `backend/.env` から投入する例:

```bash
# シェル履歴に残したくない場合は fly secrets set を対話で
set -a && source backend/.env && set +a
fly secrets set \
  SPEECH_PROVIDER=amivoice \
  TRUST_PROXY=1 \
  ALLOWED_ORIGINS=https://voice-canvas-app.fly.dev \
  AMIVOICE_API_KEY="$AMIVOICE_API_KEY" \
  AMIVOICE_WS_URL="${AMIVOICE_WS_URL:-wss://acp-api.amivoice.com/v1/nolog/}" \
  AMIVOICE_ENGINE="${AMIVOICE_ENGINE:--a-general}"
```

- `AMIVOICE_WS_URL` は末尾 `/nolog/` 必須（起動時検証）
- クーポン・無料枠・使用量は [USAGE_MONITORING.md](USAGE_MONITORING.md) と公式ダッシュボードで確認

## 3. デプロイ

本機に Docker が無くても、Fly のリモートビルダで構築できる。

通常のリリース（チェック → 必要なら commit/push → デプロイ）:

```bash
./scripts/release.sh --ship          # 自動コミット + push main + deploy
./scripts/release.sh --deploy        # チェック後に deploy のみ
```

手動だけなら:

```bash
fly deploy --ha=false
fly scale count 1 --yes
```

完了後:

```bash
fly status
curl -sS https://voice-canvas-app.fly.dev/api/health
# → {"status":"ok","speechProvider":"mock"} または "amivoice"
```

ブラウザで `https://voice-canvas-app.fly.dev` を開き、ホームが表示されること。  
音声モードではマイク許可 → 1ゲーム通し。WebSocket 失敗時は DevTools と `fly logs` を見る。

**実績（2026-12-03）**:
- mock で初回デプロイ成功（`/api/health`・ホーム 200）
- 同日、secrets で AmiVoice 有効化。`/api/health` → `speechProvider":"amivoice"`（キーは secrets のみ・ログ非出力）
- 同日、公開名を `voice-canvas-app` に変更（`voice-canvas` は Fly 全体で使用済み）。health=`amivoice` / ホーム 200。マシンは 1 台

## 4. 公開後に記録するもの

- デモ URL を [EVIDENCE.md](../EVIDENCE.md)・[article-draft.md](../article-draft.md)・README に記入
- [RELEASE_CHECKLIST.md](../RELEASE_CHECKLIST.md) の本番 HTTPS / Origin を更新
- 金額・APIキーはリポジトリに書かない

## 5. 止め方・削除

```bash
fly scale count 0 --yes -a voice-canvas-app   # マシン停止
# fly apps destroy voice-canvas-app           # 完全削除（取り消し不可）
```

## トラブルシュート

| 症状 | 確認 |
|---|---|
| health が落ちる | `fly logs`。amivoice なのにキー未設定だと起動失敗 |
| WS が Origin 拒否 | `ALLOWED_ORIGINS` が公開 URL と一致しているか（http/https・ホスト名） |
| マイクが使えない | HTTPS か。ブラウザのサイト設定 |
| スリープ後の初回が遅い | `auto_stop_machines`。デモ直前に一度 URL を叩く |
| 無料枠・マシン数 | `fly platform vm-sizes` / ダッシュボード。他アプリと枠を共有。HA で 2 台できた場合は `fly scale count 1 -a voice-canvas-app` |
