# Blind Canvas

Don't draw. Just talk.

お題の絵を見ながら、図形・色・位置・大きさを**声だけ**で指示して再現する日本語Webゲーム。作った絵は最後まで見えず、結果発表で正解とのギャップと点数を楽しみます。Zennfes Autumn 2026（AmiVoice 日常部門）向け。

## 現在の状態（2026-11-28）

- **Classicモード**が「テキスト入力（mock・練習/開発用）」と「マイク音声（AmiVoice実API）」の両方で、設定 → 準備 → 描画 → 採点 → 結果 → 再挑戦まで完結します（TASK-001〜009、014）。
- 公開ステージは7問です（Easy 5・Normal 2）。設定の既定は Normal・60秒です。
- **未実装（P0）**: 初回チュートリアル、結果PNG共有、音声を既定入力にする、Docker/本番配信/CI、実機（iOS/Android）確認。詳細は [docs/HANDOFF.md](docs/HANDOFF.md) と [docs/TASKS.md](docs/TASKS.md)。
- コードはブランチ `feature/classic-voice-mvp` にあります。TASK-001〜009はローカルコミット済み、TASK-014は未コミットです（pushは所有者の明示許可後）。
- **所有者決定（2026-11-28、[ADR-010](docs/adr/ADR-010.md)）**: 公開版の既定入力は音声（UI変更はTASK-015で実装予定。現在の既定はテキスト）／Mockは開発・テスト用／開始前にAmiVoiceへ音声を送信しない／nolog維持／回転文法・複数命令は保留。

## 前提

- Node.js 24系、Python 3.11+（開発確認は 3.12）、Google Chrome（E2E用）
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

画面の「入力方法」は「テキスト入力（練習・開発用）」になります。発話をテキスト欄に入力します（例: 「中央に赤い丸を描いて」「完成」）。マイクは使わず、音声はどこにも送信されません。

### B. 音声（AmiVoice実API）

APIキーは**バックエンドの環境変数のみ**で扱います（フロント・Git・ログには含めません）。

```bash
cd backend
cp ../.env.example .env                   # .env は .gitignore 済み
# .env を編集（キーはチャットやコミットに貼らない）:
#   SPEECH_PROVIDER=amivoice
#   AMIVOICE_API_KEY=<発行したAPIキー>
#   AMIVOICE_WS_URL=wss://acp-api.amivoice.com/v1/nolog/   # 末尾の / が必須（ログ保存なし）
. .venv/bin/activate
uvicorn app.main:app --port 8000 --env-file .env          # .env を変えたら再起動
curl localhost:8000/api/health            # → "speechProvider":"amivoice"
```

別ターミナルで `cd frontend && npm run dev`。

- `SPEECH_PROVIDER=amivoice` でキー未設定、または上流URLが `.../nolog/` でない場合は**起動に失敗**します。
- 8000番で `{"detail":"Not Found"}` と出るのは `/` を開いたときの正常な応答です（画面は 5173 番）。
- 実APIは**課金対象**です（ログ保存なし 0.04125円/秒（税込）、毎月60分無料。クーポン適用範囲は所有者がダッシュボードで確認）。追加の実API試験は所有者の許可後にのみ行ってください。
- 任意: `AMIVOICE_PROFILE_WORDS="中央 ちゅうおう|水色 みずいろ"` でセッション限定の単語登録（既定は無効。効果は未確認）。
- バックエンドのログ（`blind_canvas.relay`）にはセッション開始/終了・音声秒数・コードのみを出力し、音声・文字起こし・キーは出しません。

### 実際に音声でプレイする

1. 上記Bでバックエンドとフロントを起動し、http://localhost:5173 を開く（マイクはlocalhostまたはHTTPSのみ）。
2. 「Play」→「入力方法」で「音声（マイク）」を選び、外部送信への同意にチェック →「次へ」。
3. ブラウザのマイク許可を「許可」→「準備完了」を確認して「開始」。
4. お題を見ながら、日本語で**1回に1つずつ**話す。例:
   「中央に赤い丸を描いて」「その上に青い三角形」「右上に小さな黄色い丸」「最後の丸を少し小さくして」「戻す」「全部消して」（→「はい」）「完成」。
5. 「認識中: …」（途中結果。作品は変わらない）が出て、発話が確定すると「〜を追加しました」と通知される。聞き取れないときは「認識できませんでした」と出るので言い直す。
6. 「完成」と言う、または「完成して終了」ボタン／時間切れで採点され、結果画面で正解と作品を比較できる。

## テスト

```bash
cd frontend && npm run typecheck && npm test && npm run build     # 198 passed
cd backend && . .venv/bin/activate && python -m pytest            # 93 passed
cd e2e && npx playwright test                                      # 8 passed（要Chrome）
python3 scripts/validate_specs.py                                  # 仕様キットの静的検証（要 jsonschema, pyyaml）
```

- E2Eは疑似マイク＋fake AmiVoiceを使い、実API・APIキー・外部ネットワークを使いません。専用ポート（フロント5174・バックエンド8100・fake 8765）なので開発サーバ（5173/8000）と共存できます。
- 実API疎通スクリプト（**課金対象・要許可**）: `cd backend && python -m tools.real_api_smoke --i-understand-this-calls-the-real-api --url ws://localhost:8010/ws/speech <16kHz mono WAV>`

## ディレクトリ

```
frontend/   React + TypeScript + Vite（domain=純粋ロジック, features=ゲーム/音声, app=画面）
backend/    FastAPI（/ws/speech 中継、制限、AmiVoice上流）
e2e/        Playwright
contracts/  JSON Schema（ステージ、内部WebSocket契約）
docs/       仕様・タスク・引き継ぎ
```

## ドキュメント

- **[引き継ぎ書（Cursor向け）](docs/HANDOFF.md)** — 現状・差異・課題・次のタスク・再開手順
- [実装タスクと実行記録](docs/TASKS.md)
- [目的・成功指標](docs/PRODUCT.md) / [仕様の入口](docs/SPEC.md) / [検証](docs/ACCEPTANCE.md)
- [コンテスト・体験検証](docs/specs/CONTEST.md) / [成果記録](docs/EVIDENCE.md)
- [仕様更新の履歴](docs/CHANGELOG.md) / [開始用プロンプト](START_HERE.md)

開発エージェント用: Claude Code は `CLAUDE.md`（`AGENTS.md` をimport）、Cursor は `AGENTS.md` と `.cursor/rules` を使用。Skillsは `.claude/skills/` に一元化。User Rulesは任意で `docs/CURSOR_USER_RULES.md` を手動設定。

リリース前チェック: チャットで `/release`、または `./scripts/release.sh`（`--ship` で main へ自動コミット＋push。デプロイは TASK-012 未整備）。

## 公式資料

- https://docs.amivoice.com/llms.txt
- https://acp.amivoice.com/amivoice_api/price/
- https://zenn.dev/contests/zennfes-autumn-2026-amivoice
- https://cursor.com/docs/rules / https://code.claude.com/docs/en/skills
