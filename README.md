# Voice Canvas

Don't draw. Just talk.

（旧仮称 Blind Canvas。リポジトリ／Docker イメージ名は当面 `blind-canvas`）

お題の絵を見ながら、図形・色・位置・大きさを**声だけ**で指示して再現する日本語Webゲーム。作った絵は最後まで見えず、結果発表で正解とのギャップと点数を楽しみます。Zennfes Autumn 2026（AmiVoice 日常部門）向け。

## 現在の状態（2026-12-01）

- **Classic**がテキスト（mock）とマイク音声（AmiVoice）で、遊び方 → 設定 → 準備 → 描画 → 採点 → 結果（PNG共有）→ 再挑戦まで完結（TASK-001〜009、014、015）。
- 公開ステージは20問（Easy6・Normal6・Hard5・Expert3）。既定は **音声入力**（サーバが `amivoice` のとき）／ Classic・Normal・60秒。「すぐ遊ぶ」で開始、詳細は「条件を選ぶ」から。
- **TASK-012（実装分）**: エラー再試行、マイク track 終了検知、Docker＋静的配信、`TRUST_PROXY`、GitHub Actions CI、使用量監視手順。
- **未完了（P0）**: 実機（iOS Safari / Android）確認、本番 HTTPS 上の WebSocket 確認、競合記事のデモ収録・人の声10種記録（TASK-017残）、第三者プレイテスト（TASK-016）、公開・応募（TASK-013）。
- コードはブランチ `feature/classic-voice-mvp`。**push・公開・課金は所有者の明示許可後**。
- 記事草稿: [docs/article-draft.md](docs/article-draft.md) ／ 比較調査: [docs/EVIDENCE.md](docs/EVIDENCE.md)

## 確認済み / 未確認の環境

| 環境 | 状態 |
|---|---|
| デスクトップ Chrome（ローカル・E2E） | 確認済み（mock / 疑似マイク） |
| 実マイク（所有者・基本プレイ） | 確認済み（件数・認識率は未記録） |
| iOS Safari / Android Chrome | **未確認（NOT_RUN）** |
| Docker 同一オリジン起動 | 実装済み。イメージビルドの CI 外手動確認は任意 |
| 本番 HTTPS + WebSocket（Fly.io） | **AmiVoice 有効** https://voice-canvas-app.fly.dev/ （[docs/ops/FLY_DEPLOY.md](docs/ops/FLY_DEPLOY.md)）。ブラウザ通しは要確認 |

## 前提

- Node.js 24系、Python 3.11+（開発確認は 3.12）、Google Chrome（ローカル E2E）
- 音声を使う場合: AmiVoice APIキー（バックエンドの `.env` にのみ設定）

## セットアップ（初回のみ）

```bash
# Backend
cd backend
python3 -m venv .venv && . .venv/bin/activate
pip install -e ".[dev]"

# Frontend
cd ../frontend && npm install

# E2E（任意）
cd ../e2e && npm install
```

## 起動

### A. APIキーなし（mock・テキスト入力）

```bash
# ターミナル1
cd backend && . .venv/bin/activate
uvicorn app.main:app --port 8000          # GET /api/health → speechProvider: mock

# ターミナル2
cd frontend && npm run dev                # http://localhost:5173（/api,/ws は8000へ中継）
```

サーバが mock のときはテキスト入力になります。発話例: 「中央に赤い丸を描いて」「完成」。

### B. 音声（AmiVoice実API）

APIキーは**バックエンドの環境変数のみ**で扱います（フロント・Git・ログには含めません）。

```bash
cd backend
cp ../.env.example .env                   # .env は .gitignore 済み
# .env を編集（キーはチャットやコミットに貼らない）:
#   SPEECH_PROVIDER=amivoice
#   AMIVOICE_API_KEY=<発行したAPIキー>
#   AMIVOICE_WS_URL=wss://acp-api.amivoice.com/v1/nolog/   # 末尾の / が必須
. .venv/bin/activate
uvicorn app.main:app --port 8000 --env-file .env
curl localhost:8000/api/health            # → "speechProvider":"amivoice"
```

別ターミナルで `cd frontend && npm run dev`。

- `SPEECH_PROVIDER=amivoice` でキー未設定、または上流URLが `.../nolog/` でない場合は**起動に失敗**します。
- 実APIは**課金対象**です。追加の実API試験は所有者の許可後のみ。
- 使用量監視: [docs/ops/USAGE_MONITORING.md](docs/ops/USAGE_MONITORING.md)

### C. Docker（同一オリジン・静的配信）

```bash
docker build -t blind-canvas .
docker run --rm -p 8000:8000 \
  -e SPEECH_PROVIDER=mock \
  -e ALLOWED_ORIGINS=http://localhost:8000 \
  blind-canvas
# → http://localhost:8000
```

AmiVoice を使う場合は実行時にキーを渡し、`ALLOWED_ORIGINS` を公開 Origin に合わせる。逆プロキシ背後では `TRUST_PROXY=1`（信頼できる入口でのみ）。

### D. Fly.io（HTTPS 公開）

単一コンテナを Fly に載せる。詳細は [docs/ops/FLY_DEPLOY.md](docs/ops/FLY_DEPLOY.md)。

```bash
# アプリ確保済み: voice-canvas-app（2026-12-03）
fly secrets set SPEECH_PROVIDER=mock TRUST_PROXY=1 \
  ALLOWED_ORIGINS=https://voice-canvas-app.fly.dev
fly deploy
# → https://voice-canvas-app.fly.dev
```

音声にする場合は許可後に `SPEECH_PROVIDER=amivoice` と `AMIVOICE_API_KEY` を secrets へ（キーを Git / チャットに貼らない）。

### 実際に音声でプレイする

1. B または C で起動し、マイクが使える Origin（localhost または HTTPS）を開く。
2. 初回は「すぐ遊ぶ」で「遊び方」へ。音声既定なら同意チェック →「すぐ遊ぶ」。詳細は「条件を選ぶ」。
3. マイク許可のあと描画開始。**1回に1つずつ**話す。
4. 「完成」またはボタン／時間切れで結果。結果画像の保存が可能（不完全結果は共有不可）。

## テスト

```bash
cd frontend && npm run typecheck && npm test && npm run build
cd backend && . .venv/bin/activate && python -m pytest
cd e2e && npx playwright test                                      # ローカルは Chrome
python3 scripts/validate_specs.py
```

- CI: `.github/workflows/ci.yml`（frontend / backend / specs / e2e with Chromium）
- E2Eは疑似マイク＋fake AmiVoice。実API・外部ネットワーク不使用。

## ディレクトリ

```
frontend/   React + TypeScript + Vite
backend/    FastAPI（/ws/speech 中継、制限、静的配信オプション）
e2e/        Playwright
Dockerfile  単一コンテナ（フロント dist + API）
docs/       仕様・タスク・記事草稿・EVIDENCE
```

## ドキュメント

- **[引き継ぎ書](docs/HANDOFF.md)** — 現状・差異・次タスク
- [実装タスク](docs/TASKS.md) / [記事草稿](docs/article-draft.md) / [成果記録](docs/EVIDENCE.md)
- [目的](docs/PRODUCT.md) / [仕様](docs/SPEC.md) / [検証](docs/ACCEPTANCE.md)
- [使用量監視](docs/ops/USAGE_MONITORING.md)

リリース: `/release --ship` または `./scripts/release.sh --ship`（チェック → push main → Fly デプロイ）。チェックのみは引数なし。

## 公式資料

- https://docs.amivoice.com/llms.txt
- https://acp.amivoice.com/amivoice_api/price/
- https://zenn.dev/contests/zennfes-autumn-2026-amivoice
