# 引き継ぎ書（Claude Code → Cursor）

作成: 2026-11-28 / 対象: TASK-001〜009 完了時点。2026-11-28 に TASK-014（公開7問）を実装。正本は仕様（PRODUCT/SPEC/specs/*）とTASKS。本書は「いまの実装がどうなっているか」「何が未確認か」「次に何をするか」の要約で、仕様を変更するものではない。

> **TASK-014**: ステージは7問（Easy 5・Normal 2）。既定は Normal / 60秒。変更は未コミット。次は TASK-015。

> **Git状態**: 動作確認済みコードは所有者の指示（2026-11-28）でブランチ `feature/classic-voice-mvp` にローカルコミット済み（`frontend` / `backend` / `e2e` / `docs` の4コミット＋決定事項の反映コミット）。**pushはしていない**（AGENTS.md: pushは明示許可後）。コミット前にステージ内容へキー実値が無いことを検査済み（`.env` は未追跡）。

> **所有者決定（2026-11-28、[ADR-010](adr/ADR-010.md)）**: ①公開版の既定入力は**音声**（Mockは開発・テスト用。**UI変更は未実装→TASK-015**）、②Ready中のマイク使用中表示は許容・**開始前はAmiVoiceへ音声を送信しない**（実装・テスト済み）、③回転文法・複数命令は**保留**（プレイテストで判断）、④**nolog維持**。

## 1. 現状サマリ

**動くもの**: Classicモードが「テキスト入力（mock）」と「マイク音声（AmiVoice実API）」の両方で、Home → 設定 → 準備 → 描画 → 終了待ち → 採点 → 結果 → 再挑戦まで完結する。所有者が実マイクで「音声入力・図形描画・採点・結果表示」の基本動作を確認済み（2026-11-28）。

**まだ無いもの（P0）**: 初回チュートリアル、結果PNG共有、音声を既定入力にする、競合比較/記事/デモ、Docker・CI・本番配信、実機（iOS/Android）確認、第三者プレイテスト、公開・応募。ステージは7問まで実装済み（TASK-014）。

### 検証レベル（何をどこまで確認したか）

| 領域 | 検証内容 | レベル |
|---|---|---|
| 描画・パーサー・reducer・採点・状態機械・7ステージの100点再現 | Vitest 198件（`frontend`）。実APIが返したfinal本文のパースを含む | 自動テスト済み |
| 画面（Classic全体・音声経路） | Playwright 8件（Chrome・疑似マイク・fake AmiVoice） | 自動E2E済み（Chromeのみ） |
| 中継サーバ（契約・状態・制限・解放） | pytest 93件（fake上流＋localhost上の実ソケット） | 自動テスト済み |
| AmiVoice実API（認証・nolog接続・partial/final・終了・切断） | `backend/tools/real_api_smoke.py` で合成音声（macOS `say`）を送信。約25秒分 | 実API確認済み（合成音声） |
| 実マイク（人の声）での基本プレイ | 所有者が確認（詳細な件数・認識率は未記録） | 手動確認済み（基本動作のみ） |
| 認識率・遅延の体感・雑音耐性・10種類の発話・時間切れ/明示終了の実API確認 | 未実施 | **NOT_RUN** |
| iOS Safari / Android Chrome / 他ブラウザ | 未実施 | **NOT_RUN** |
| HTTPS・Docker・Fly.io上のWebSocket・本番Origin | 未実施 | **NOT_RUN** |
| 第三者プレイテスト・競合比較・記事・デモ | 未実施 | **NOT_RUN** |

### TASK-009: 「基本動作確認」と「未完了の受け入れ条件」の区別

| 区分 | 項目 | 状態 |
|---|---|---|
| 基本動作確認（**完了**） | 実API: 認証・nolog接続・音声送信・partial/final・終了・切断解放（合成音声） | 完了 |
| 基本動作確認（**完了**） | 実マイクで音声入力→図形描画→採点→結果表示の基本動作（所有者の手動確認。件数・認識率は未記録） | 完了 |
| 基本動作確認（**完了**） | キー非露出の検査、起動時検証 | 完了 |
| 受け入れ条件（**未完了**） | 実APIで10種類以上の発話例・時間切れ・明示終了（ACCEPTANCE 13.2） | **未完了**（TASK-017で所有者が実プレイ。追加の実API試験は再許可） |
| 受け入れ条件（**未確認**） | 終了後のマイク使用インジケータ消灯（実機ブラウザ） | 未確認（TASK-012） |
| 受け入れ条件（**未完了**） | iOS Safari / Android Chrome実機、Docker起動、HTTPS配下のWebSocket | 未完了（TASK-012） |
| 受け入れ条件（**未計測**） | 人の声での認識率・遅延の体感・雑音耐性、失敗発話の収集 | 未計測（TASK-016/017） |
| 所有者確認（**未**） | 請求ダッシュボードの使用量・クーポン適用範囲 | 未確認 |

テスト数の最終実測（2026-11-28）: `frontend` typecheck/build 成功・テスト 186 passed（14ファイル）、`backend` 93 passed、`e2e` 8 passed、`scripts/validate_specs.py` PASS。

## 2. 起動・テスト（README参照）

- 開発: バックエンド `cd backend && . .venv/bin/activate && uvicorn app.main:app --port 8000 --env-file .env`、フロント `cd frontend && npm run dev`（http://localhost:5173、`/api` `/ws` は8000へ中継）。
- `.env` は `backend/.env`（gitignore済み）。実キーは所有者のローカルにのみある。**値を表示・コピー・コミットしない**。変数名の確認は `sed 's/=.*//' backend/.env`。
- テスト: `cd frontend && npm run typecheck && npm test` / `cd backend && . .venv/bin/activate && python -m pytest`（`python -X dev -W error::RuntimeWarning -m pytest` も通る）/ `cd e2e && npx playwright test`。
- E2Eは専用ポート（フロント5174・バックエンド8100・fake AmiVoice 8765）で、開発サーバ（5173/8000）と共存できる。Viteの同一プロジェクト多重起動ロックを `--bypass-lock` で回避している。要ローカルのGoogle Chrome。
- 実API疎通スクリプト: `cd backend && python -m tools.real_api_smoke --i-understand-this-calls-the-real-api --url ws://localhost:8010/ws/speech <16kHz mono WAV...>`（**課金対象。所有者の許可が必要**）。

## 3. コードの地図

```
frontend/
  public/worklets/pcm-capture.js      AudioWorklet（実sampleRate→16kHz、区間平均リサンプラ、s16le、100msチャンク、flush）
  src/domain/                         純粋ロジック（UI・通信に依存しない）
    drawing/  types dictionary geometry dimensions placement svg validate
    commands/ types lexicon parser apply        parseCommand / applyCommand（お題を受け取らない）
    scoring/  hungarian pair score types        scoreArtwork（最大重みマッチング）
    artwork.ts result.ts
  src/features/game/                  reducer.ts（純粋な状態機械）, useGame.ts（タイマー・アダプター接続）,
                                      interpreter.ts, deps.ts（GameDeps注入）, config.ts, types.ts
  src/features/speech/                types.ts(SpeechAdapter) mock.ts amivoice.ts microphone.ts factory.ts useSpeechProvider.ts
  src/app/                            App.tsx, screens/(Home Settings Ready Play Result Error), useNow.ts
  src/data/stages/                    index.ts + 7問（house/signal/snowman/tree/flag/robot/rocket）
  tests/                              Vitest（fixtures/stages/<id>.commands.json = 推奨発話列、real-api-transcripts.json）
backend/
  app/config.py                       設定読込・起動時検証（ConfigError）
  app/api/speech.py                   /ws/speech
  app/services/relay.py               中継セッション（契約・状態・制限・解放）
  app/services/amivoice.py            上流wire protocol（s/p/e, U/A）+ profileWords検証
  app/services/upstream_ws.py         実接続（websockets, Authorization: Bearerヘッダ）
  app/services/limits.py              同時接続/ゲーム回数/日次音声秒数
  tests/ tools/real_api_smoke.py tests/e2e_server.py(E2E専用起動)
e2e/                                  Playwright（classic.spec.ts, voice.spec.ts）
```

設計の要点（変更時の前提）:
- **パーサー/reducer/採点は純粋関数**で、お題を参照しない（REQ-CM-001）。状態機械は `createGameReducer(deps)` に `interpret/clear/score` を注入する。
- **音声は `SpeechAdapter` 抽象**。mock（テキスト）とAmiVoiceは同一インターフェース。確定(final)のみがゲームに適用され、途中結果(partial)は表示専用。`segmentId` の重複・旧セッションは無視。
- **APIキーはバックエンドのみ**。上流認証は `Authorization: Bearer` ヘッダ（`s` コマンドにキーを含めない）。ブラウザは自アプリの `/ws/speech` にだけ接続。
- 上流は nolog URL 固定（`wss://acp-api.amivoice.com/v1/nolog/`、末尾`/`必須。起動時に検証）。
- 期限は `performance.now()` 基準。FINALIZINGへは一度だけ遷移。終了待ち5秒・準備10秒（サーバ側は準備アイドル120秒）。

## 4. 仕様と実装の差異

凡例: **要承認**=仕様変更または判断が必要 / **要対応**=P0で直す / **許容**=仕様の範囲内の実装判断 / **P1以降**。

| # | 仕様 | 実装 | 扱い |
|---|---|---|---|
| 1 | P0: ステージ5問以上（Easy/Normal各1以上）。初回はClassic/Normal/60秒 | 7問（Easy 5・Normal 2）。既定は Normal / 60秒。チュートリアルで Easy の5図形を使う導線は未実装 | **ステージは対応済み**（TASK-014）。初回導線は TASK-015 |
| 2 | P0: 初回チュートリアル（ルール・発話例・開始導線） | 未実装（Homeに短い説明のみ） | **要対応**（TASK-015） |
| 3 | P0: 結果PNG共有（正解・発話を含めない） | 未実装 | **要対応**（TASK-015） |
| 4 | UI S03 Ready に「マイク許可・音声送信の説明」 | 音声送信の説明と**同意チェックは設定画面(S02)**。Readyは説明文のみ。同意なしでは音声モードに進めない | **許容**（REQ-UI-003の「同意省略不可」は満たす。S03配置の可否は要確認） |
| 5 | Classicでマイクは描画開始から | 準備時にマイクを開いて許可を取り、`started`まで音声を破棄。**Ready画面の間もマイク使用中表示が出る** | **決定済み・許容**（ADR-010。開始前の音声送信禁止はAC-SP-002-02として維持） |
| 6 | SPEECH 10.4: prepareで接続・設定確認、sは描画開始直前 | prepareはサーバ設定確認のみ。**上流接続は`start`時**（仕様の「開始時に再接続」に沿う）。上流の認証失敗等は「開始」押下後に出る | **許容** |
| 7 | GAME 3.3: 失敗→「エラー・再試行」→C | ErrorScreenは「設定に戻る」のみ（再試行ボタンなし） | **要対応**（TASK-012） |
| 8 | GAME 11: マイク権限取消・ネットワーク切断を扱う | ネットワーク切断・マイク拒否は対応。**プレイ中のマイクtrack終了（権限取消・デバイス切断）は未検知** | **要対応**（TASK-012） |
| 9 | GAME 3.2: 図形数をお題フィルタに | 未実装（難易度・「おまかせ/お題N」のみ。お題タイトルは設定で見せない） | P1寄り（要確認） |
| 10 | 7.3: タイムを結果に表示（点数には加えない） | 結果画面に未表示 | **要対応**（軽微。TASK-015） |
| 11 | COMMANDS: `Command.rotation?` | 回転の発話文法は未実装。三角形は常に上向き（逆さ三角形は発話不可） | **保留**（所有者決定。プレイテストで必要性を判断。COMMANDS.md「保留事項」） |
| 12 | 複数命令は句読点で曖昧なく分割できる場合のみP1 | 「と」・複数動詞・複数図形は `unsupported` で拒否 | **保留**（所有者決定。実プレイの失敗発話を集計して判断。UXリスク→§5） |
| 13 | SPEECH: 空文字・棄却は無視 | `A`の`code`が`o`/`c`・空文は無視、その他の`code`は致命エラー。末尾の句読点・`...`（partial）は正規化/表示のみ | **許容** |
| 14 | 仕様に無い: 単語登録 | `AMIVOICE_PROFILE_WORDS`（`profileWords`）を追加。**既定は無効**（実APIで効果を確認できず） | **許容**（要承認扱いにするなら無効のまま維持） |
| 15 | SECURITY: Origin許可リスト | 許可リスト外**および Origin なし**を拒否（より厳格） | **許容** |
| 16 | SECURITY: IP/セッション単位のレート制限 | IP単位のみ（`ws.client.host`）。プロキシ背後では全員が同一IPに見える | **要対応**（TASK-012: 信頼するX-Forwarded-Forの設定） |
| 17 | ARCH: 本番はビルド済み静的ファイルをFastAPIが配信。Dockerfile | 未実装（開発はVite proxyのみ） | **要対応**（TASK-012） |
| 18 | SECURITY: 使用量監視 | `blind_canvas.relay` のINFOログ（状態・終了コード・音声秒数・final数のみ）を追加。ダッシュボード/アラートは無し | **許容**（運用手順はTASK-012/013） |
| 19 | 入力方法（ADR-010: 公開版の既定は音声） | 設定に「音声/テキスト(練習・開発用)」の切替あり。**サーバが`amivoice`でも現在の既定はテキスト** | **決定済み・未実装**（既定を音声にする変更はTASK-015。音声非対応サーバのみテキストにフォールバック） |
| 20 | ACCEPTANCE: モバイル/他ブラウザ実機確認 | 未実施。AudioWorklet・autoplay・`AudioContext.resume`の挙動は未確認 | **要対応**（TASK-012） |

## 5. 技術的課題・リスク（優先度順）

1. ~~未コミット~~ → 所有者の指示でコミット済み（上記Git状態）。pushは未実施。
2. **締切**: コンテスト締切は2026-12-16（日本時間の時刻は提出前に再確認）。2026-11-28時点で残り約18日。P0未完了が多いので、P1（010/011/019）は着手しない。
3. **人の声での認識の頑健性が未測定**。合成音声では「中央」が「順応/ジュノー」に誤認識された事例あり（人の声では基本動作を確認）。パーサーは辞書外の語を**推測せず拒否**する設計のため、誤認識＝「認識できませんでした」で言い直しになる。実プレイの失敗発話を集め、`frontend/tests/fixtures/real-api-transcripts.json` に追加する運用が有効。ユーザー辞書（`AMIVOICE_PROFILE_WORDS`）は効果未確認。
4. **連続発話の拒否によるUX**: 「中央に赤い丸、その上に青い四角」のように1息で話すと `unsupported`。チュートリアルで「1回に1つ」を明示する（TASK-015）。複数命令対応はP1で仕様承認が必要。
5. **新ステージの実音声での自然さは未確認**（§4-1は7問まで対応済み）。再現は発話列で100点。制約は変わらない（相対配置は直前の図形に接する、サイズは辞書値、回転なし）。人の声での通しは所有者の実プレイ。
6. **本番配信が未整備**（Docker・静的配信・HTTPS・Fly.io WebSocket・本番Origin・X-Forwarded-For）。マイクはHTTPS必須（localhost除く）。
7. **実機互換が未確認**（iOS Safari/Android Chrome）。AudioWorkletとユーザー操作後の`AudioContext`再開、マイク許可の挙動は特に要確認。
8. **マイクtrack終了の未検知**（§4-8）、**再試行導線なし**（§4-7）、**Ready中のマイク使用中表示**（§4-5）。
9. **コスト/契約**: nologは「ログ保存あり」より割高（0.04125円/秒 vs 0.0275円/秒、税込）。毎月60分無料。所有者はクーポン適用済みと申告（ダッシュボード未確認）。アプリ側上限（日次1800秒・10ゲーム/時/IP・同時5/IP1）は維持。
10. **依存・再現性**: backendはlockfile無し（`pyproject.toml`で直接依存のみ固定）。npmは`^`範囲＋コミット済みの`package-lock.json`。TypeScript 7 / Vite 8 / Vitest 5 など、npmが解決した最新版を使用（互換問題は今のところ無し）。pytestで `httpx`/Starlette TestClient の非推奨警告が1件。
11. **テストの安定性**: バックエンドのasyncio/WebSocketテストは0.3〜0.5秒のタイムアウト値を使う（低速CIで要調整の可能性）。E2Eは初回に1度だけ原因不明の失敗あり（再実行5回以上は成功、待機を15秒に延長）。
12. **採点の重み（25/35/20/15/5）は仮説**。描画順・重なりは採点対象外（仕様通り）。納得感はプレイテストで確認（TASK-016）。
13. 単一プロセス前提（制限カウンターは再起動でリセット。複数インスタンス化の前に共有ストアが必要）。
14. 公開ビルドにmockアダプターが含まれる（「テキスト入力（練習・開発用）」と表示）。ADR-010によりMockは開発・テスト用。公開ビルドに残すかは公開前確認（TASK-013）で所有者が判断。

## 6. 次に実装するP0タスク（推奨順）

実行順序はTASKSの依存と優先度に従う（番号順ではない）。P0の目的は「コンテスト受賞・独自の体験・反響」。

| 順 | タスク | 内容と最初の一手 | 完了の目安（AC） |
|---|---|---|---|
| 1 | **TASK-014** P0の5問以上・全再現テスト | **DONE**（2026-11-28）。7問。実音声での自然さ確認は未 | AC-ST-001-01, AC-ST-002-01 |
| 2 | **TASK-015** 初回チュートリアル・結果PNG共有・音声を既定入力に | **音声を既定入力にする（ADR-010）**: サーバが`amivoice`のとき入力方法の初期値を音声にし、音声非対応のときだけテキスト（練習・開発用と明示）。Ready中を含め開始前に音声を送信しない挙動（AC-SP-002-02）を回帰させない。チュートリアル（ルール・発話例・「1回に1つ」・対応コマンド（描画/修正/終了））と初回導線（Classic/Normal/60秒）。音声送信同意は省略不可（現在は設定画面）。結果PNGは端末内でCanvas生成（作品・スコア・ゲーム名・モード・お題名のみ。**正解画像・発話・個人情報・キーを含めない**）。Web Share APIは対応時のみ、未対応/失敗時は保存案内。不完全結果は共有不可。結果画面にタイム表示（§4-10）も | AC-UI-003-01, AC-UI-004-01 |
| 3 | **TASK-017**（並行可）競合比較・審査観点・記事草稿・実音声デモ | `docs/EVIDENCE.md` に競合/類似記事の比較を記録。記事は再現性（手順・コード断片）と技術的知見（逐次処理・確定結果のみ反映・型付きコマンド・Hungarian採点・実API遅延/失敗例）を軸に。実音声デモ（30〜60秒）と、ACCEPTANCEの「実APIで10種類の発話・時間切れ・明示終了」確認は**所有者の実プレイ**が必要（実API追加試験は再許可） | AC-CT-001, AC-CT-003 |
| 4 | **TASK-012** 障害・モバイル・セキュリティ・CI | 再試行導線、マイクtrack終了の検知、Dockerfile＋FastAPIでの静的配信、X-Forwarded-For設定、HTTPS配下のWebSocket確認、iOS/Android実機、GitHub Actions（frontend/backend/e2e。E2EはChromiumの導入が必要）、使用量監視手順。公開は所有者承認後 | REQ-GM-004, REQ-SEC-001〜003, REQ-UI-001 |
| 5 | **TASK-016** 第三者プレイテスト（10人目標・匿名・同意済みのみ） | 失敗発話を収集して辞書・チュートリアル・UXを改善、再検証。EVIDENCEに匿名集計のみ記録 | AC-CT-002 |
| 6 | **TASK-013** 公開前確認・記事完成・公開応募 | `release-check` Skill。**公開・応募・課金・pushは所有者の明示許可後のみ** | AC-SEC-003-01, AC-CT-003 |

保留（P1。P0の見込み・品質・予算を確認してから）: TASK-010（残り3モード）、011（20問）、019（利用計測。方式提案と承認が先）。TASK-018は公開後の手動観測。

## 7. 所有者決定事項と、なお判断が必要な事項

### 決定済み（2026-11-28、[ADR-010](adr/ADR-010.md)・各仕様書に反映済み）
1. 動作確認済みコードをGitに保存（完了。ブランチ `feature/classic-voice-mvp`、ローカルコミット）。
2. 公開版の既定入力は**音声**、Mockは開発・テスト用（UI変更はTASK-015）。
3. Ready画面のマイク使用中表示は許容。**開始前にAmiVoiceへ音声を送信しない**（AC-SP-002-02）。
4. 回転文法・複数命令は**保留**（TASK-016の失敗発話で判断）。
5. **nolog維持**。

### なお所有者の判断・許可が必要（Cursorは独断で進めない）
1. push・PR作成・マージ（明示許可後）。
2. 公開ビルドにテキスト入力（mock）UIを残すか（TASK-013）。
3. 追加の実API試験・デプロイ・公開・応募・課金操作（すべて明示許可）。
4. 回転・複数命令を採用する場合の仕様変更案の承認（プレイテスト後）。
5. 請求ダッシュボードでのクーポン適用範囲と使用量の確認（所有者作業）。

## 8. 再開手順（Cursor）

1. `AGENTS.md` → `docs/PRODUCT.md` → `docs/SPEC.md` → `docs/TASKS.md` → 本書の順に読む。`.claude/skills/review-spec` に従い、実態との差異を確認してから着手する。
2. `git status` / `git log --oneline` で、ブランチ `feature/classic-voice-mvp` のコミット済み状態から始まることを確認する（pushは未実施。以降のコミットは所有者の方針に従う）。
3. §2のコマンドで全テストを実行する。TASK-014時点の frontend は 198 passed、E2E は 8 passed。backend は 93 passed（TASK-014では未変更）。
4. TASK-015から着手（§6）。各タスク終了時にTASKSへ「状態・変更ファイル・AC・実行コマンドと結果・未検証事項」を追記する（テンプレートはTASKS末尾）。
5. 禁止事項（AGENTS.md）: 仕様の独断変更、無関係なリファクタ、画像生成AI/LLM APIの追加、対象画像によるコマンド補完、秘密情報の表示・コミット、未許可の実API呼び出し、テストの弱体化。ファイル削除・公開・課金・pushは明示許可。
