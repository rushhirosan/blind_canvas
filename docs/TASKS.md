# 実装タスク v0.3.0

TASK-001〜009とTASK-014は実装・検証済み（2026-11-28時点。詳細は各「実行記録」と [HANDOFF](HANDOFF.md)）。実装後に状態、変更ファイル、AC/テスト結果、残課題を追記する。依存タスクの完了前は着手しない（計画・調査は可）。コードはブランチ `feature/classic-voice-mvp` にローカルコミット済み（pushは所有者の明示許可後）。

| ID | Phase | 内容 | 要件 | 依存 | 状態 |
|---|---|---|---|---|---|
| TASK-001 | 0 | React/FastAPI初期化・型・テスト基盤 | REQ-DR-001, REQ-SP-001 | — | DONE |
| TASK-002 | 1 | SVG描画・座標・境界 | REQ-DR-001, REQ-DR-002 | 001 | DONE |
| TASK-003 | 1 | Classic画面・状態機械・タイマー・mock | REQ-GM-001, REQ-GM-002, REQ-GM-003, REQ-GM-004, REQ-SP-001, REQ-UI-001, REQ-UI-002 | 002 | DONE |
| TASK-004 | 2 | コマンド解析・編集・履歴 | REQ-CM-001, REQ-CM-002, REQ-CM-003, REQ-CM-004 | 003 | DONE |
| TASK-005 | 2 | 採点と結果画面 | REQ-SC-001, REQ-SC-002, REQ-SC-003 | 004 | DONE |
| TASK-006 | 2 | 初期ステージ再現テスト・Classic縦切り | REQ-ST-002, REQ-UI-001 | 005 | DONE |
| TASK-007 | 3 | WebSocket契約・fake上流・サーバ制限 | REQ-SP-002, REQ-SP-003, REQ-SP-004, REQ-SP-005, REQ-SEC-001, REQ-SEC-002 | 006 | DONE |
| TASK-008 | 3 | AudioWorklet・実APIアダプター | REQ-SP-002, REQ-SP-003, REQ-SP-004, REQ-SP-005 | 007 | DONE |
| TASK-009 | 3 | 許可後の実API試験 | REQ-SP-005, REQ-SEC-003 | 008 | DONE（実API疎通・基本プレイまで。残検証はTASK-009の記録とHANDOFF参照） |
| TASK-010 | 4 (P1) | 残り3モード・観察時間設定 | REQ-GM-001, REQ-GM-002, REQ-GM-003, REQ-GM-004, REQ-UI-002 | 006 | DONE |
| TASK-011 | 4 (P1) | 合計20ステージ・全再現テスト | REQ-ST-001, REQ-ST-002 | 014 | DONE |
| TASK-012 | 5 | 障害・モバイル・セキュリティ・CI | REQ-GM-004, REQ-SEC-001, REQ-SEC-002, REQ-SEC-003, REQ-UI-001 | 009,014 | DONE（実装・自動テストまで。実機/本番HTTPSは NOT_RUN） |
| TASK-013 | 6 | 公開前確認・記事完成・承認後公開応募 | REQ-SEC-003, REQ-CT-003 | 012,016,017 | IN_PROGRESS（チェックリスト済み。公開は BLOCKED） |
| TASK-014 | 4 | P0の5問以上・全再現テスト | REQ-ST-001, REQ-ST-002 | 006 | DONE |
| TASK-015 | 4 | 初回チュートリアル・結果PNG共有・音声を既定入力にする（ADR-010） | REQ-UI-003, REQ-UI-004 | 006 | DONE |
| TASK-016 | 5 | 第三者プレイテスト・改善・再検証 | REQ-CT-002 | 009,012,015 | IN_PROGRESS（キット済み。実施・集計は所有者） |
| TASK-017 | 3〜5 | 競合比較・審査観点・記事草稿・実音声デモ | REQ-CT-001, REQ-CT-003 | 009 | IN_PROGRESS（比較・草稿済み。デモ/10発話は所有者） |
| TASK-018 | 7 | 公開後のKPI観測・受賞結果記録 | REQ-CT-004 | 013 | TODO |
| TASK-019 | 4 (P1) | 利用計測の方式提案・承認後のみ実装 | REQ-CT-004, REQ-SEC-001 | 006 | TODO |

## 実行順序と優先度
- P0: 001〜009 → 014・015・017 → 012 → 016 → 013。依存を満たすものは並行可。017の比較調査・記事構成は初期から準備可、完了には実音声デモが必要。
- 010・011・019はP1。P0の完了見込み・品質・予算を確認してから着手。実装したP1には該当ACと回帰試験を適用し、公開前に再検証する。
- 018は公開後の手動観測。結果未発表中はIN_PROGRESS。コンテスト受賞の成否でタスクの実装完了を判定しない。
- P0の順序は番号順ではなく依存・優先度で判断する。デモ・記事草稿は早めに準備する。

## 引き継ぎ地点
詳細は **[HANDOFF.md](HANDOFF.md)**（コードの地図・仕様と実装の差異・技術課題・所有者判断事項・再開手順）。

- **現在（2026-12-03）**: TASK-001〜012・014・015完了。Fly AmiVoice 公開済（voice-canvas-app）。`release.sh --ship` が Fly デプロイまで含む。ホーム「条件を選ぶ」／「残念！」。016/017/013はプレイテスト・デモ動画・Zenn/応募が残。
- **次に着手（所有者）**: 公開URLで音声通し確認、プレイテスト、デモ収録・10発話、Zenn公開・応募。締切 2026-12-16。
- **別エージェントへの引き継ぎ**: 最初にreview-specで実態を確認し、HANDOFFの手順で再開する。コードはブランチ `feature/classic-voice-mvp` にコミット済み（pushは未実施）。実API追加試験・デプロイ・公開・応募・pushは明示許可が必要。
- 途中終了時はIN_PROGRESSと残りの作業を記録。未実行テストはNOT_RUN。

### 所有者決定事項（2026-11-28。[ADR-010](adr/ADR-010.md)）
1. 動作確認済みコードをGitに保存 → **完了**（ブランチ `feature/classic-voice-mvp`、ローカルコミットのみ。**pushはしていない**）。
2. 公開版の既定入力は**音声**。Mockは開発・テスト用として維持。**UI変更は未実装 → TASK-015に追加**（サーバが音声非対応のときだけテキストにフォールバック）。
3. Ready画面のマイク使用中表示は許容。ただし**開始前にAmiVoiceへ音声を送信しない**（AC-SP-002-02。クライアント・サーバとも実装・テスト済み）。
4. 回転文法・複数命令の仕様拡張は**保留**（プレイテストで判断。COMMANDS.md参照）。
5. **nolog維持**（SECURITY.md参照。単価は割高と承知の上で維持）。

### 完了事項と未検証事項（区別）

| 区分 | 内容 |
|---|---|
| **完了（自動テスト済み）** | 描画・座標・境界、パーサー（辞書外は拒否）、編集/Undo/全消去確認/上限、Hungarian採点、状態機械（期限・一度だけ終了・旧セッション無視・終了待ち5秒）、中継サーバ（契約・Origin・状態・フレーム/速度/総量・日次予算・同時接続・解放）、AudioWorklet変換（44.1/48kHz→16kHz、ブロック境界、s16le）、Classic画面とBlind表示、公開7ステージの再現（各100点。Easy 5・Normal 2） |
| **完了（E2E・Chrome疑似マイク）** | 音声経路（マイク→Worklet→WebSocket→中継→fake AmiVoice→ゲーム→結果）、マイク拒否、時間切れ、中断、全消去確認 |
| **完了（実API・合成音声）** | 認証（無効キーは`UPSTREAM_AUTH`）、nolog接続、`started`約0.15秒、partial/final（final約0.7秒後）、stop→ended 0.07秒、切断時の解放（約0.12秒で再接続可）、キー非露出（成果物・ログ） |
| **完了（所有者の手動確認）** | 実マイクでの音声入力・図形描画・採点・結果表示の基本動作（件数・認識率は未記録） |
| **未検証（NOT_RUN）** | 人の声10種・時間切れ・明示終了の体系記録／iOS Safari・Android Chrome／本番HTTPS・Fly.io WebSocket／Dockerイメージのローカルビルド（本機にdocker無し）／請求ダッシュボード突合／第三者プレイテスト／デモ動画／スクリーンリーダー監査 |
| **未実装（P0）** | デモ収録・記事公開体裁の仕上げ（TASK-017残）。第三者プレイテスト（TASK-016）。公開応募（TASK-013） |

## 実行記録

### TASK-001 — DONE
- 要件 / AC: REQ-DR-001（型・固定パレット。AC-DR-001-01の描画変換はTASK-002）、REQ-SP-001（`SpeechAdapter`/`SpeechEvent`型。AC-SP-001-01のmock実装はTASK-003）。
- 変更ファイル: `frontend/`（package.json, lock, tsconfig, vite.config.ts, index.html, src/main.tsx, app/App.tsx, styles/global.css, domain/drawing/types.ts, features/speech/types.ts, tests/types.test.ts）、`backend/`（pyproject.toml, app/config.py, app/main.py, tests/test_health.py）、README.md。
- 実行コマンドと結果（すべてネットワーク・実API不使用）:
  - `cd frontend && npm run typecheck` → 成功 / `npm test` → 3 passed / `npm run build` → 成功
  - `cd backend && python -m pytest` → 5 passed（httpx/starlette TestClientの非推奨警告1件）
  - uvicorn(8000)+vite(5173)起動、`curl localhost:5173/api/health` → `{"status":"ok","speechProvider":"mock"}`（proxy疎通）
  - `python3 scripts/validate_specs.py` → PASS
- 依存追加の理由: react/react-dom/vite/@vitejs/plugin-react/typescript/vitest（ARCHITECTURE指定の基盤）、fastapi/uvicorn（中継サーバ）、pytest/httpx（テスト）。pydantic-settingsは不要と判断し不採用。
- 未検証事項 / 次の作業: Playwright(e2e)・Dockerfile・CIは未導入（e2eはTASK-006以降、CI/DockerはTASK-012）。backendのlockfileは未作成（pyprojectで版固定）。`backend/.venv`はgitignore済み。TASK-002へ。

### TASK-002 — DONE
- 要件 / AC: REQ-DR-001（AC-DR-001-01）、REQ-DR-002（AC-DR-002-01は配置関数 `placeRelative` で検証。コマンド経由の検証はTASK-004のreducerテストで再確認）。
- 変更ファイル: `frontend/src/domain/{result.ts, drawing/dictionary.ts, geometry.ts, dimensions.ts, placement.ts, svg.ts, validate.ts}`、`src/components/ShapeCanvas.tsx`、`src/styles/global.css`、`tests/drawing.test.ts`。
- 実行コマンドと結果: `npm run typecheck` 成功 / `npm test` 19 passed。
- 設計判断: 図形データは小数6桁に丸める（浮動小数点誤差対策）。絶対配置は中心クランプ、相対配置は収まらなければ `out_of_bounds`（暗黙にずらさない）。サイズが0.8を超える指定（例: とても大きい×横長）は `out_of_bounds`。線の「縦」は回転90、線幅は0.02固定。
- 未検証事項: ブラウザでの目視（TASK-003で画面と合わせて確認）。

### TASK-003 — DONE
- 要件 / AC: AC-GM-001-01, AC-GM-002-01, AC-GM-003-01, AC-GM-004-01, AC-SP-003-01（状態機械側）, AC-UI-002-01, AC-UI-001-01（結果画面の骨格。内訳はTASK-005）。AC-SP-001-01（mockのfinalがパーサーを通る）はTASK-004で検証する。
- 変更ファイル: `frontend/src/features/game/{types,reducer,config,deps,useGame}.ts`、`features/speech/mock.ts`、`domain/{artwork.ts,scoring/types.ts}`、`data/stages/{index.ts,house-01.json}`、`app/{App.tsx,useNow.ts,screens/*}`、`styles/global.css`、`tsconfig.json`(resolveJsonModule)、`vite.config.ts`(tsx対象)、`tests/{game-reducer,game-config,mock-adapter}.test.ts(x)`。
- 実行コマンドと結果: `npm run typecheck` 成功 / `npm run build` 成功 / `npm test` 28 passed（※この時点で `tests/game-reducer.test.ts` が作成漏れだったことをTASK-004で発見し追加。reducerの検証はTASK-004の記録を参照）。
- 設計: reducerは純粋関数 `createGameReducer(deps)`。パーサー(`interpret`)と採点(`score`)を `GameDeps` として注入し、TASK-003では暫定の `placeholderDeps`（TASK-004で `defaultDeps` に置換済み）。期限は `performance.now()` 基準、`TICK`/`FINAL` 双方で判定し FINALIZING へは一度だけ遷移。終了コマンド後のfinalは無視、期限後・ボタン後のfinalは受理。終了待ち5秒・準備10秒のタイムアウトは `useGame` が管理。
- 未検証事項: ブラウザでの実画面確認・E2E（TASK-006で実施）。モード選択UIはP1未実装のためClassicのみ表示し他モードは非表示とした。全消去の確認(5秒)はTASK-004で状態機械へ追加。

### TASK-004 — DONE
- 要件 / AC: AC-CM-001-01, AC-CM-002-01, AC-CM-003-01, AC-CM-004-01, AC-DR-002-01（コマンド経由で再確認）, AC-SP-001-01（mock→`interpretUtterance`→パーサー経路）、TASK-003のreducer系AC（AC-GM-003-01/004-01, AC-SP-003-01）も同時に検証。
- 変更ファイル: `frontend/src/domain/commands/{types,lexicon,parser,apply}.ts`、`features/game/{interpreter.ts,deps.ts,reducer.ts,types.ts,useGame.ts}`、`app/screens/PlayScreen.tsx`、`app/App.tsx`、`tests/{parser,apply,game-reducer,play-screen}.test.ts(x)`。
- 実行コマンドと結果: `npm run typecheck` 成功 / `npm test` 122 passed（8ファイル）。
- 設計: 辞書の最長一致トークナイザ。辞書にない語は推測せず `unknown_command`。否定・数量・複数命令（「と」、複数動詞）・位置/図形の重複は `unsupported`、必須項目欠落は `missing_field`。対象解決・境界は `applyCommand`（`no_target/ambiguous_target/no_reference/out_of_bounds/limit_exceeded/nothing_to_undo/nothing_to_clear`）。全消去は状態機械の `pendingClear`（5秒、はい/いいえ・画面ボタン、期限切れで解除）。操作数は成功した編集のみ計上しUndoは計上しない（100回超過後もUndo可）。
- 仕様解釈・追加（要確認）: ①`rotation`の発話文法は未実装（Commandの`rotation?`は未使用。三角形は常に上向き）。②色変更で色が2つある場合は「前=対象の色、後=変更後」。③「縦/横」単独も縦長/横長として受理。④`はい/いいえ`以外の発話は確認中は拒否通知のみ。
- 未検証事項: 実際の音声認識結果での解析成功率（TASK-009以降の実音声で検証）。画面でのブラウザ確認はTASK-006。

### TASK-005 — DONE
- 要件 / AC: AC-SC-001-01, AC-SC-002-01, AC-SC-003-01, AC-UI-001-01（内訳・ヒント含む）。SCORING.md 7.5の全ケース（100/80/83/85/0/0/配列順交換100）をテスト化。
- 変更ファイル: `frontend/src/domain/scoring/{hungarian,pair,score}.ts`、`features/game/deps.ts`（`scoreArtwork`に接続）、`app/screens/ResultScreen.tsx`、`styles/global.css`、`tests/{scoring,result-screen}.test.ts(x)`。
- 実行コマンドと結果: `npm run typecheck` 成功 / `npm test` 139 passed（10ファイル）。ランダム200ケースでHungarianが全順列の総当たり最大値と一致。
- 設計: 同種ペアのみ対応（異種は全要素0・対応なし扱い）、`score=round(100*W/max(n,m))`。内訳は`配点×(要素の合計)/max(n,m)`で、その合計を丸め前の総合点(`rawScore`)とするため必ず一致。等価回転は`canonicalLook`で正規化（円:回転無視、矩形:90度は幅高さ入れ替え・180度同一、線:180度同一、三角形:角度一致）。Hungarianは決定的（同点時も同じ割当）。
- 未検証事項: 配点・重みの納得感は仮説（SPEC 17）で、プレイテスト（TASK-016）で検証。描画順・重なりは採点対象外（仕様通り）。

### TASK-006 — DONE
- 要件 / AC: AC-ST-002-01（house-01）、AC-UI-001-01、AC-GM-001-01/002-01、AC-UI-002-01、REQ-GM-003（期限）をE2Eで確認。AC-ST-001-01（5問以上）はTASK-014で対応（現状はhouse-01の1問のみ）。
- 変更ファイル: `frontend/tests/{stages.test.ts,fixtures/stages/house-01.commands.json}`、`frontend/src/app/screens/SettingsScreen.tsx`（提供中の難易度から初期選択）、`e2e/{package.json,package-lock.json,playwright.config.ts,tests/classic.spec.ts}`、README.md、.gitignore。
- 実行コマンドと結果: `frontend: npm run typecheck` 成功 / `npm test` 143 passed（11ファイル）/ `npm run build` 成功。`backend: python -m pytest` 5 passed。`e2e: npx playwright test` 6 passed（ローカルのGoogle Chrome、mock、バックエンド不要）。`scripts/validate_specs.py` PASS。
- 再現テスト: `import.meta.glob` で `tests/fixtures/stages/<stageId>.commands.json` を読み、全ステージに発話列fixtureを要求。発話列を実パーサー経由で適用し、全操作成功・正解と同じ描画順の外観・100点を検証。新ステージ追加時はfixture必須（無いとテスト失敗）。fixtureは `examples/house-01.commands.json` のコピー。
- E2Eの内容: Play→設定→準備→開始→house-01の発話列→「完成」→100点・結果画面・再挑戦／空作品0点／理解不能発話の通知と全消去確認／75秒でCustom／中断／仮想時計での時間切れ自動採点。
- 依存追加の理由: `@playwright/test`（ARCHITECTURE指定のE2E。ブラウザはダウンロードせずインストール済みChromeを使用）。
- 未検証事項: モバイル・iOS Safari・Android実機、レスポンシブの目視、スクリーンリーダー実機、他ブラウザ。Easyのみの1ステージで、初回Classic/Normal/60秒の既定は Normal ステージ追加後に有効（TASK-014）。初回チュートリアル・結果PNG共有（TASK-015）、マイク解放の実機確認（実マイクはTASK-008）は未実装。

### TASK-007 — DONE
- 要件 / AC: AC-SP-002-01（サーバ側）, AC-SP-003-01（segmentIdの単調増加・空/棄却はfinalにしない）, AC-SP-004-01, AC-SP-005-01, AC-SEC-002-01, AC-SEC-003-01（起動失敗）, AC-SEC-001-01の一部（メッセージ・ログにキー/音声/全文を出さない）。
- 変更ファイル: `backend/app/{config.py,main.py,api/speech.py,services/{amivoice,relay,limits}.py}`、`backend/tests/{fakes.py,test_limits.py,test_amivoice_protocol.py,test_relay_ws.py,test_config.py}`、`backend/pyproject.toml`（devに`jsonschema==4.26.0`）、`.env.example`（`MAX_GAMES_PER_HOUR`,`MAX_SESSIONS_PER_IP`）。
- 実行コマンドと結果: `cd backend && python -m pytest` → 77 passed。`python -X dev -W error::RuntimeWarning -m pytest` も 77 passed（非スレッドセーフなfake操作を修正）。通常モードで連続4回成功。`scripts/validate_specs.py` PASS。すべてネットワーク・実API不使用。
- 設計:
  - `services/amivoice.py`: 上流のwire protocol（`s LSB16K -a-general resultUpdatedInterval=1000`、`p`+PCMのバイナリ、`e`、`U`/`A`、S/E/C/G/R無視、`A`のcode=="" かつ text非空のみfinal、棄却(o,c)は無視、致命コードはエラー）。`UpstreamTransport`プロトコル越しなので接続実装と分離。上流の生エラー文は保持せず自アプリのコードへ分類。
  - `services/relay.py`: 契約(`speech.schema.json`)どおりの `/ws/speech`。pydanticの厳格モデルがJSON Schemaと同じ判定になることをテスト。Origin許可リスト（Originなしも拒否、上流へ接続しない）、状態遷移、start前の音声拒否、フレーム検証（偶数長・最大32,000B）、送信速度（実時間×1.25+2秒バースト）、総量（描画秒+2秒）、日次予算、同時接続(IP1/全体5)、ゲーム回数(10/時/IP)、準備30秒・開始10秒・終了待ち5秒の時間制限（`asyncio.timeout`で一括）、終了・例外・切断時に上流/タスク/スロットを必ず解放。停止後に届いた音声は破棄。
  - `config.py`: `SPEECH_PROVIDER=amivoice`でキー未設定、またはURLが `wss://…/nolog/` でない場合は起動失敗。キーは `repr` に出ない。
- 未実装（意図的）: 実際の上流WebSocket接続（TASK-008）。amivoiceモードで`connector`未指定の場合は `UPSTREAM_UNAVAILABLE` を返す（無言で成功しない）。`SPEECH_PROVIDER=mock`ではサーバ中継は `PROVIDER_DISABLED`（mockはブラウザ内）。
- 未検証事項（実API・TASK-008/009で確認）: ①`Authorization: Bearer`ヘッダでの認証が実際に通るか（公式ドキュメント上の方式。通らなければ`s`の`authorization=`へ切替）。②nologエンドポイントの契約条件・利用料金。③上流の`e`応答後の挙動・実遅延。④プロキシ背後のクライアントIP（Fly.io等でX-Forwarded-Forを信頼する設定はデプロイ時に追加）。⑤上限カウンターは単一プロセス前提で再起動でリセット。
- 公式仕様の参照: 2026-11-28 に docs.amivoice.com の WebSocketインタフェース/コマンドと応答/音声フォーマット/ログ保存/制限事項を確認（取得内容は調査エージェント経由。実装前に原文との再照合を推奨）。

### TASK-008 — DONE（実API疎通はTASK-009で確認済み）
- 要件 / AC: AC-SP-001-01/002-01/003-01/004-01/005-01（クライアント・サーバ両側、fake上流）、AC-SEC-001-01（キーが成果物・ログ・メッセージに出ない）の一部。
- 公式仕様の確認（2026-11-28、docs.amivoice.com を調査エージェント経由で取得。原文との再照合を推奨）: 認証は `Authorization: Bearer <APIキー>` ヘッダ（この場合 `s` に `authorization=` を書かない。優先順位は s内 > Bearer > Sec-WebSocket-Protocol）。音声は `p`+PCM のバイナリ、終了は `e`。`LSB16K`は16kHz/16bit/LE/ヘッダなし。nologは `wss://acp-api.amivoice.com/v1/nolog/`（末尾`/`必須、無いとログ保存あり）。
- 変更ファイル（バックエンド）: `backend/app/services/upstream_ws.py`（`websockets`による実接続。401/403→`UPSTREAM_AUTH`、接続不可→`UPSTREAM_UNAVAILABLE`、websocketsのログをWARNING固定でヘッダ非出力）、`app/main.py`（既定コネクタを実接続に）、`app/services/relay.py`（未実装コネクタを削除）、`app/config.py`（準備アイドル120秒）、`pyproject.toml`（`websockets==17.4`固定）、`tests/{test_upstream_ws.py,e2e_server.py}`。
- 変更ファイル（フロント）: `public/worklets/pcm-capture.js`（AudioWorklet。実`sampleRate`→16kHz、区間平均リサンプラ（位相・余剰をブロック間保持）、s16le、100ms=3,200Bチャンク、flush）、`src/features/speech/{microphone,amivoice,factory,useSpeechProvider}.ts`、`features/game/{useGame,reducer,types}.ts`（入力方式`inputMode`、エラー分類）、`app/screens/{Settings,Ready,Play}Screen.tsx`、`app/App.tsx`、`tests/{pcm-capture,amivoice-adapter}.test.ts`、`tsconfig.json`・`package.json`（`@types/node`: テストのfs/vm用の型定義のみ）。E2E: `e2e/{playwright.config.ts,tests/voice.spec.ts}`。
- 実行コマンドと結果（実API・インターネット不使用）: `frontend: npm run typecheck` 成功 / `npm test` 182 passed（13ファイル）/ `npm run build` 成功 / dist内に`Bearer`・`AMIVOICE_API_KEY`・上流URL・`authorization`の文字列なし。`backend: python -m pytest` 83 passed（`-X dev -W error::RuntimeWarning`でも83 passed）。`e2e: npx playwright test` 8 passed（Chrome疑似マイク→AudioWorklet→WebSocket→中継→localhostのfake AmiVoice→ゲーム→結果。mock系6件を含む）。`validate_specs.py` PASS。
- 動作: 音声モードは `/api/health` が `amivoice` のときだけ選択可。外部送信への同意（チェック）が必須。準備時にマイク許可とWS接続、`started`後だけPCM送信、停止時は端数をflushして即マイク解放、残りのfinalとendedはサーバ接続で受信。partialは表示のみ、finalのみ適用（segmentId重複・旧セッションは無視）。Mock（テキスト入力）は引き続き利用可能で、既定はテキスト。
- 未検証事項（記録時点。実API関連はTASK-009で確認済み）: ①実AmiVoiceでの接続・認証・認識結果 → **TASK-009で確認済み**（Bearerヘッダ認証が通ることを実API・合成音声で確認）。②実マイク（疑似デバイスのみ検証）・実際の44.1/48kHzデバイスでの音質。③iOS Safari/Android Chromeでの AudioWorklet・マイク・WebSocket。④Ready画面でマイクを開いたまま待つため、マイク使用中表示が出る点のUX評価。⑤Chrome初回起動直後のE2E失敗が1度あった（再実行5回は成功。疑似マイク初期化の遅延と推定、待ち時間を15秒に延長）。⑥HTTPS・Fly.io上のWebSocket（TASK-012）。
- 料金・契約の確認事項（公式確認、TASK-009前にユーザーが確認）: nolog（ログ保存なし）は**割高**（汎用・WebSocket: ログ保存なし 0.04125円/秒=148.5円/時、ログ保存あり 0.0275円/秒、いずれも税込）。無料枠は毎月60分（エンジンごと）。課金は発話区間のみ・1秒単位。

### TASK-009 — DONE（実API疎通・基本プレイまで。範囲外の残検証はACCEPTANCE/HANDOFFで追跡）
- 要件 / AC: AC-SP-001〜005（実API）、AC-SEC-001-01（キー非露出）、AC-SEC-003-01。ユーザー許可（2026-11-28、必要最小限の実API呼び出し）の範囲内で実施。
- 実施内容（`backend/tools/real_api_smoke.py`: ローカル中継サーバ(8010/8011番)へWebSocket接続。実APIには中継サーバが `wss://acp-api.amivoice.com/v1/nolog/` へ接続。入力は人の声ではなく macOS `say` の日本語合成音声をWAV→16kHz/mono/s16leにしたもの。実時間ペースで送信）:
  1. **無効キー**: 認証失敗 → `UPSTREAM_AUTH`（0.11秒）。サーバログにキーなし。課金なし。
  2. **実キー・2発話**（「中央に赤い丸を描いて」「右上に小さな黄色い三角形」、送信7.8秒）: `ready` 0.04s → `started` 0.15s（上流接続+`s`応答）→ partial 5件 → final 2件 → `ended`。話し始めから最初のpartialまで約1.6秒、発話終了から`final`まで約0.7秒、`stop`→`ended` 0.07秒。partialの本文は末尾に`...`が付く（公式仕様どおり。表示専用）。finalは末尾に句読点が付くことがある（「…描いて、」）がパーサーが正規化して処理できる。
  3. **認識傾向**: Eddy「中央に赤い丸を描いて」→正しく認識。Kyoko「真ん中に赤い丸を描いて」→正しく認識。**Kyoko「中央に赤い丸を描いて」→「ジュノーに…」「順応に赤い丸を描いて、」と誤認識**（同じ発話を単語登録の有無にかかわらず再現。合成音声Kyokoの発音に依存と推定）。誤認識はパーサーが推測せず「認識できませんでした」で拒否する（テスト化済み）。
  4. **単語登録(`profileWords="中央 ちゅうおう|…"`)**: 構文は実APIに受理されたが、効果は確認できず（Eddyは登録なしでも正しく認識）。**既定は無効**とし、`AMIVOICE_PROFILE_WORDS` で任意に有効化できる（入力は引用符・制御文字を拒否して検証）。実人の声で「中央」が誤認識される場合の対策候補。
  5. **切断処理**: 音声送信中に突然切断 → サーバは `session ended state=STARTED close_code=1000 audio_seconds=1.5` を記録し、上流接続を解放。直後の再接続は約0.12秒で成功（IPあたり1接続の枠も解放）。
- 実API使用量（概算）: 送信音声の合計は約25秒（うち発話区間は約13秒と推定。無音は課金対象外）。nolog 0.04125円/秒 → 約0.5円。無料枠（毎月3,600秒）の範囲内の見込み（請求画面で要確認）。
- 変更: `backend/tools/real_api_smoke.py`（`--i-understand-this-calls-the-real-api`必須）、`app/services/amivoice.py`（`profileWords`・検証）、`app/config.py`（`AMIVOICE_PROFILE_WORDS`）、`app/main.py`（`blind_canvas.*` ログをINFO出力）、`app/services/relay.py`（セッション開始/終了ログ: 状態・終了コード・音声秒数・final数のみ。終了ログを解放処理より先に出す）、`.env.example`、`frontend/tests/{real-api-transcripts.test.ts,fixtures/real-api-transcripts.json}`（実APIのfinal本文をパーサーへ通すテスト）、`e2e/`（E2Eを専用ポート 5174/8100 に分離し、開発サーバと共存。Viteは`BACKEND_ORIGIN`でプロキシ先変更可、E2Eは`--bypass-lock`）。
- 実行コマンドと結果: `frontend: npm run typecheck` 成功 / `npm test` 186 passed（14ファイル）/ `npm run build` 成功（dist内に秘密情報の文字列なし）。`backend: python -m pytest` 93 passed（`-X dev -W error::RuntimeWarning`でも93 passed）。`e2e: npx playwright test` 8 passed（3回連続）。`validate_specs.py` PASS。リポジトリ内（.env除く）にAPIキーの実値がないことを確認。
- 契約・料金（公式 acp.amivoice.com/amivoice_api/price/ ほか。2026-11-28確認）: 汎用エンジンのWebSocketは**ログ保存なし 0.04125円/秒（148.5円/時）、ログ保存あり 0.0275円/秒**（税込）。毎月60分（3,600秒）無料（エンジンごと）。課金は発話区間のみ・1秒単位。月の合計が税抜50円未満なら請求なし。nolog利用に追加の契約条件は公式ページで確認できず（実キーで接続できた）。ログ保存ありを選ぶと割安だが、音声・結果が提供側に保存され製品改善に使われうる（SPEC/SECURITYはnolog固定のため変更しない）。
- **所有者の実マイク確認（2026-11-28）**: 「実マイクによる音声入力、図形描画、採点、結果表示の基本動作を確認」。確認件数・認識率・遅延の体感・失敗発話は未記録。
- **TASK-009で「基本動作確認」として完了したことと、「未完了の受け入れ条件」の区別**:

| 区分 | 項目 | 状態 | 根拠・担当 |
|---|---|---|---|
| 基本動作確認（完了） | 認証・nolog接続・音声送信・partial/final・終了・切断解放（実API、合成音声） | 完了 | `real_api_smoke`の実測（本記録） |
| 基本動作確認（完了） | 実マイクでの音声入力→図形描画→採点→結果表示の基本動作 | 完了（所有者の手動確認。件数・認識率は未記録） | 所有者 2026-11-28 |
| 基本動作確認（完了） | キー非露出（dist・ログ・リポジトリ）、起動時検証 | 完了 | 検査コマンドの結果 |
| 未完了のAC（ACCEPTANCE 13.2） | 実APIで**少なくとも10種類の発話例**・**時間切れ**・**明示終了**の確認 | **未完了** | TASK-017のデモ収録（所有者の実プレイ。追加の実API試験は再許可）→EVIDENCEへ記録 |
| 未完了のAC | 終了後のマイク使用インジケータ消灯（ブラウザ実機） | **未確認** | TASK-012の実機確認 |
| 未完了のAC | iOS Safari / Android Chrome / デスクトップChrome実機（未確認環境はREADMEに明記） | **未完了** | TASK-012 |
| 未完了のAC | Dockerからの起動・HTTPS配下のWebSocket | **未完了** | TASK-012 |
| 未完了のAC | 人の声での認識率・遅延の体感・雑音耐性、初回の失敗発話の収集 | **未計測** | TASK-016/017（EVIDENCE: AmiVoice実API精度・遅延・失敗例） |
| 未完了のAC | 請求ダッシュボードでの使用量・クーポン適用範囲の突合 | **未確認** | 所有者 |
- クーポン: ユーザーより「クーポン適用済みでAmiVoiceは無料のはず」との申告あり（2026-11-28）。ダッシュボード（要ログイン）は未確認。対象エンジン・接続方式（WebSocket/nolog）・金額/秒数の上限・有効期限、および実使用量の突合をユーザーが確認する。アプリ側の上限（日次1800秒・10ゲーム/時/IP・同時接続）は無料でも維持する。
- 未検証・未確認事項: ①実マイク（人の声）でのClassic通しプレイ → **基本動作は所有者が確認済み**。残り: 人の声で「中央」等が正しく認識される割合・遅延体感・BGM/雑音の影響。②iOS Safari / Android Chrome。③HTTPS・Fly.io上のWebSocket、本番Origin、プロキシ背後のクライアントIP（X-Forwarded-For）。④日次上限（1800秒）・ゲーム回数（10/時）の実運用での妥当性。⑤`profileWords` の効果（効果が確認できるまで無効）。⑥公式の請求ダッシュボードでの実使用量の突合。⑦1ゲーム中の上流の最大セッション/無音タイムアウトの実挙動（公式: 無音600秒、データ無し60秒で切断）。⑧合成音声で「中央」が誤認識された件が人の声でも起きるか。起きる場合はチュートリアルの例文を「真ん中に」にする、または位置省略（既定は中央）を案内する案を要検討（仕様変更に当たるため承認が必要）。

### プレイ中の発話ログ改善（2026-11-28、TASK-015前の体験改善）
- 目的: 音声/テキストの確定発話が反映・拒否されたかをログに残し、拒否理由と正しい言い方のヒントを示して学習できるようにする（作品は非表示のまま。AC-UI-002-01維持）。
- 変更: `features/game/{types,reducer,coach}.ts`、`PlayScreen.tsx`、`global.css`、`tests/{coach,game-reducer,play-screen}.test.*`
- 検証: `frontend` typecheck + Vitest 204 passed（当時）。main へマージ・push 済み。

### 説明口調の受理（2026-11-29、実プレイの拒否ログに対応）
- 目的: 「〜があります／です」「四角い」「棒」など AmiVoice の自然な言い回しで拒否されすぎる問題を緩和（Fun）。複数命令の推測はしない。
- 変更: `domain/commands/lexicon.ts`、`features/game/coach.ts`、`PlayScreen.tsx`、`docs/specs/COMMANDS.md`、parser/coach テスト
- 検証: `frontend` typecheck + Vitest 210 passed。未コミット。
- 次: TASK-015。所有者確認後にコミット／push。

### coach「棒→線」誤導の修正（2026-11-29、実プレイ拒否ログ）
- 要件: REQ-CM-001（同義語棒は受理）。拒否ヒントが辞書と矛盾して「棒は線と言え」と誘導していた問題を修正。
- 原因: `coachRejectedCommand` が「認識できません」かつ発話に「棒」のとき、同義語追加前の文言のまま棒→線へ誘導していた。実ログ「黒い棒がいて、縦長の棒を書いて、」の主因はASR崩れ・2文つなぎ。
- 変更: `features/game/coach.ts`、`tests/coach.test.ts`
- 検証: `npm run typecheck` 成功 / `npm test` 211 passed。
- 未検証: 実AmiVoiceでの同発話の再プレイ（NOT_RUN）。

### 発話区切りが早すぎる件（2026-11-29、実マイク）
- 症状: 考えながらの短い間で「真ん中に」「青の」などが確定→パーサー拒否。AmiVoice 既定 `postTime=550ms` が短い。
- 対応: `s` に `segmenterProperties="postTime=1500"` を既定付与（公式 VAD 調整）。`AMIVOICE_SEGMENTER_PROPERTIES` で上書き可（空=上流既定）。
- 変更: `backend/app/services/{amivoice,relay}.py`、`config.py`、`.env.example`、関連テスト。
- 検証: `cd backend && python -m pytest` 101 passed。実マイク体感は NOT_RUN（uvicorn 再起動後に所有者確認）。

### 大きさひらがな・説明口調の拒否緩和（2026-11-30、実マイク）
- 症状: 「ちいさい」等で大きさ指定が効かない／「ベージュの色の四角の広い上に木を…」が認識不可。
- 原因: サイズ同義語が漢字中心、単独の「色」「広い」が未知語。「〜の上に」は「その上に」のみ（仕様）。「木」は図形ではない。
- 対応: ひらがな・小さめ/大きめ・広い/色(ignore)を辞書追加。coach を相対指定・木・対象なし拡縮向けに改善。COMMANDS 同義語を更新。
- 変更: `frontend/src/domain/commands/lexicon.ts`、`features/game/coach.ts`、`docs/specs/COMMANDS.md`、関連テスト。
- 検証: `npm run typecheck` 成功 / `npm test` 220 passed。実マイク再プレイは NOT_RUN。

### 名前付き相対配置（大きさ付き）（2026-11-30、所有者要望）
- 要件: REQ-CM-001 / REQ-DR-002 の拡張。1命令のまま「ベージュの四角の下にオレンジの三角」「小さい四角の上に大きい赤い丸」を受理。候補0/複数は推測せず拒否。
- 変更: `commands/{types,parser,apply}.ts`、`coach.ts`、`docs/specs/COMMANDS.md`、parser/apply/coach テスト。
- 検証: `npm run typecheck` 成功 / `npm test` 226 passed。実マイクは NOT_RUN（フロント再読込後）。

### 完成文の色欠落を続き待ちにしない（2026-12-01、実マイク）
- 症状: 「左に縦長の線があります」が色なし拒否なのに「続きを話してください」になりループする。
- 対応: `looksCompleteUtterance` で述語・依頼付きは hold 対象外。断片（真ん中に等）の連結は維持。
- 変更: `features/game/{coach,reducer}.ts`、coach/reducer テスト。
- 検証: `npm run typecheck` 成功 / `npm test` 253 passed。

### 音声ストップワード待ち＋範囲外ヒント（2026-12-01）
- 症状: 「緑の丸の」が即反映／「黄の上に赤」が範囲外なのに名前付き相対のヒント。
- 対応: voice のみ、applied でも書いて/あります等まで hold。範囲外は下から小さい丸を積むヒント。text は従来どおり。
- 変更: `features/game/{coach,reducer}.ts`、テスト。
- 検証: `npm run typecheck` 成功 / `npm test` 258 passed。

### 「大きく書いて」複数命令誤拒否（2026-11-30、実マイク）
- 要件 / AC: REQ-CM-001（1確定発話=1命令。追加の大きさ同義語）。
- 症状: 「下に灰色の丸を大きく書いて／変えて」が「複数の指示は1回ずつ」で拒否。途中確定の「下にグレーの」「真ん中に」は図形不足で拒否（segmenter 調整済み、体感は未再確認）。
- 原因: 辞書の`大きく`が resize 専用で、追加動詞・位置付きの`変えて`と共存すると複数命令扱いになった。
- 対応: 追加＋大きく→size=l、位置付き＋色＋図形＋大きく変えて→追加、色なし大きく変えて→拡大。色変更と拡大の同時は拒否のまま。
- 変更: `frontend/src/domain/commands/parser.ts`、`tests/parser.test.ts`、`docs/specs/COMMANDS.md`。
- 検証: `npm run typecheck` 成功 / `npm test` 235 passed。実マイク再プレイは NOT_RUN（フロント再読込後）。

### 途中確定・誤認識でゲーム不能（2026-11-30、実マイク）
- 要件: REQ-SP-003 / REQ-CM-001（finalのみ適用は維持しつつプレイ可能にする）。
- 症状: 「真ん中に」「水色の」が短い間で確定→拒否。「塩を大きく変えて」など丸の誤認識。
- 対応: `postTime=2500`、`profileWords`既定ON（丸/灰色/描いて等）、色・図形欠落の断片は拒否せず次finalと連結。
- 変更: `backend/app/services/amivoice.py`、`config.py`、`.env.example`、`frontend/src/features/game/{types,reducer,coach}.ts`、SPEECH/COMMANDS、関連テスト。
- 検証: `frontend` typecheck / `npm test` 239 passed。`backend` pytest 101 passed。backend 再起動済み。実マイク体感は NOT_RUN（所有者確認）。

### 四角→資格の同音誤認識（2026-11-30、実マイク）
- 症状: 「真ん中にベージュの四角を描いて」が「資格」と返り unknown_command。
- 対応: 辞書で `資格`/`しかく`→四角、`塩`→丸。profileWords に `四角 しかく`。
- 変更: `lexicon.ts`、`amivoice.py`、COMMANDS、parser/reducer テスト。
- 検証: `npm test` 242 passed。backend 再起動済み。実マイク NOT_RUN（リロード後）。

### 描いて→履いて・丸い余剰（2026-11-30、実マイク）
- 症状: 「…四角を履いて」「左に丸い青い丸を書いて」が unknown。言い直し導線が弱い。
- 対応: `履いて`→add、`丸い`/`まるい`→ignore。PlayScreen に「戻して」案内。
- 変更: `lexicon.ts`、`PlayScreen.tsx`、`coach.ts`、COMMANDS、parser テスト。
- 検証: `npm test` 244 passed。実マイク NOT_RUN（リロード後）。

### 大きさ案内・長方形=横長（2026-11-30、実プレイ）
- 症状: ロボットお題で普通サイズのまま重なり、長方形が正方形に見える。細かい数値制御は仕様外。
- 対応: `長方形` 既定で wide。PlayScreen に大きさ／横長／「小さくして」案内。
- 変更: `lexicon.ts`、`parser.ts`、`PlayScreen.tsx`、COMMANDS、parser テスト。
- 検証: `npm test` 245 passed。

### 右隣・左隣（2026-11-30、所有者要望）
- 対応: `右隣`/`左隣`（ひらがな含む）→左右。単独「隣」は拒否＋coach。profileWords にも追加。
- 変更: `lexicon.ts`、`coach.ts`、`PlayScreen.tsx`、`amivoice.py`、COMMANDS、テスト。
- 検証: `npm test` 251 passed / amivoice protocol 31 passed。backend 再起動済み。

### 名前付き相対＋描いて拒否（2026-12-01、実マイク）
- 症状: 「ベージュの四角の上に赤い三角を描いて」が「図形は1つずつ」で拒否。
- 原因: `parseNamedRelativeAdd` が任意の `op` を禁止し、追加動詞で null になっていた。
- 対応: `op: add` のみ許可して無視。移動・削除・色変更は従来どおり名前付き相対にしない。
- 変更: `parser.ts`、parser テスト、COMMANDS。
- 検証: `npm test` 260 passed。実マイク NOT_RUN（リロード後）。

### 範囲外ヒントの向き誤り（2026-12-01、実マイク）
- 症状: 「黄色い丸の下に緑の丸」が範囲外なのに「上方向に空きがありません」と出る。
- 対応: coach が発話の上/下/左/右からヒント向きを切り替える。
- 変更: `coach.ts`、coach テスト、TASKS。
- 検証: `npm test` 260 passed。

### ambiguous / 最後の図形の上に ヒント（2026-12-01、実マイク）
- 症状: 同色複数で名前付き相対ヒントが出る／「最後の図形の上に」が「1つずつ」だけ。
- 対応: ambiguous→「その上に」誘導。「最後の図形の上に」→未対応と「その上に」例。PlayScreen にも注記。
- 変更: `coach.ts`、`PlayScreen.tsx`、coach テスト。
- 検証: `npm test` 262 passed。

### `/release` コマンド（2026-11-29）
- 追加: `.cursor/commands/release.md`、`scripts/release.sh`（チェック→任意 commit/push）。**2026-12-03**: `--ship` / `--deploy` で Fly（`fly.toml`）へデプロイするよう接続。
- 検証: `./scripts/release.sh` → frontend 210 / backend 93 / validate_specs PASS / secret scan OK。未コミット（説明口調対応とまとめて ship 可）。

### TASK-014 — DONE
- 要件 / AC: REQ-ST-001（AC-ST-001-01。AC-ST-001-02の20問はP1のTASK-011）、REQ-ST-002（AC-ST-002-01を全公開ステージに適用）。
- 変更ファイル: `frontend/src/data/stages/{index.ts,signal-01,snowman-01,tree-01,flag-01,robot-01,rocket-01}.json`、`frontend/tests/fixtures/stages/*.commands.json`、`frontend/tests/stages.test.ts`、`e2e/tests/classic.spec.ts`（既定がNormalになったため、house-01の100点E2EはEasyと`house-01`を明示選択）。
- ステージ（発話列を先に書き、実パーサーの結果を正解にした。回転なし・1発話1命令・相対配置は直前の図形に接する）:
  - Easy: house-01 赤い屋根の家（既存5）、signal-01 信号機（5・灰色筐体付き。旧4図形はだんご見た目だったため2026-12-01修正）、snowman-01 雪だるま（5）、tree-01 木と太陽（5）、flag-01 旗（4）
  - Normal: robot-01 ロボットの顔（6）、rocket-01 ロケット（6）
  - 白は背景と同色になるため、雪だるまは灰色、ロケット胴体はベージュにした。
- 実行コマンドと結果:
  - `cd frontend && npm run typecheck` 成功 / `npm test` 198 passed（14ファイル。ステージ再現が12件増加）
  - `cd e2e && npx playwright test` 8 passed
  - backend は未変更のため未再実行
- ブラウザ確認（mock、localhost:5173）: 既定は Normal・60秒・お題は robot-01 / rocket-01。Easy は120秒で5問。Hard/Expert は非表示。信号機とロボットの顔を開始し、正解が表示され作品キャンバスは「最後まで見えません」のままであることを確認。
- 未検証事項 / 次の作業: 新ステージを人の声で通した自然さは NOT_RUN（所有者の実プレイ。実API追加試験は再許可）。TASK-015へ。

### TASK-015 — DONE
- 要件 / AC: AC-UI-003-01（初回チュートリアル）、AC-UI-004-01（結果PNG共有）、ADR-010（音声を既定入力）、SCORING 7.3（結果タイム表示・点数に加えない）。
- 変更ファイル:
  - `frontend/src/app/{App.tsx,screens/{Home,HowTo,Settings,Result}Screen.tsx}`、`styles/global.css`
  - `frontend/src/features/{game/{types,reducer,useGame}.ts,share/resultImage.ts}`
  - `frontend/tests/{howto-screen,result-screen,result-image,game-reducer}.test.*`
  - `e2e/tests/{classic,voice}.spec.ts`、`docs/{TASKS,HANDOFF,adr/ADR-010,specs/UI,ACCEPTANCE}.md`
- 設計:
  - 初回 Play は遊び方へ。以降は localStorage `blind-canvas:howto-seen` でスキップ可。遊び方は再表示可能。設定の既定は Classic/Normal/60秒のまま。同意は設定で必須。
  - 入力既定: `/api/health` が `amivoice` のとき voice。手動で text を選んだあとは上書きしない。非対応時は text のみ。
  - 結果PNG: 端末内 Canvas（作品・スコア・ゲーム名・Classic・お題名・タイム）。正解・発話・キーなし。Web Share 対応時は共有、失敗/未対応はダウンロード。incomplete は共有不可。
  - 経過時間は `startedAt`/`endedAt` から算出し結果に表示（点数非加算）。
- 実行コマンドと結果:
  - `cd frontend && npm run typecheck` 成功 / `npm test` 267 passed（17ファイル）/ `npm run build` 成功
  - `cd e2e && npx playwright test` 9 passed（初回チュートリアルE2E追加）
  - `python3 scripts/validate_specs.py` PASS
- 未検証事項 / 次の作業: 実機での PNG 共有・Web Share の体感（NOT_RUN）。実マイクでのチュートリアル→音声開始の通し（所有者）。TASK-017 / TASK-012 へ。
- 追記（2026-12-02）: 遊び方文言を4モード対応に更新。「すぐ遊ぶは Classic・Normal・60秒」「他モード・難易度は設定」と明示。`howto-screen.test.tsx` 7 passed。
- 追記（2026-12-02）: 中断の戻り先を開始元に合わせる（すぐ遊ぶ→IDLE、設定→CONFIG）。結果ボタンも「ホームに戻る／設定に戻る」を切替。GAME.md 状態遷移を更新。

### TASK-012 — DONE（実装・自動テストまで。実機/本番HTTPSは NOT_RUN）
- 要件 / AC: REQ-GM-004（失敗・再試行）、REQ-SEC-001〜003（制限・公開条件の実装面）、REQ-UI-001（Error 導線）。
- 変更ファイル:
  - frontend: `ErrorScreen` 再試行、`microphone` track ended、`amivoice` MIC_ENDED、App 接続、テスト
  - backend: `client_ip` + `TRUST_PROXY`、`STATIC_DIR` 静的配信、`pyproject` build-system、テスト
  - `Dockerfile`、`.dockerignore`、`.github/workflows/ci.yml`、`docs/ops/USAGE_MONITORING.md`、README、`.env.example`、e2e Playwright CI対応
- 実行コマンドと結果:
  - `frontend` typecheck / **270 passed** / （build は前回相当）
  - `backend` **106 passed**
  - `e2e` **9 passed**
  - `validate_specs.py` PASS
  - `docker build`: 本機に docker コマンド無し → **NOT_RUN**（Dockerfile は追加済み）
- 未検証: iOS Safari / Android Chrome 実機、本番 HTTPS WebSocket、Fly.io Origin、マイクインジケータ消灯の実機、Docker イメージ実ビルド。公開デプロイは許可後。
- 次: TASK-016、TASK-017残。

### TASK-017 — IN_PROGRESS
- 要件 / AC: AC-CT-001-01（比較・審査観点）、AC-CT-003 の草稿部分（デモ・公開は未）。
- 変更ファイル: `docs/EVIDENCE.md`（応募記事・類似プロダクト比較）、`docs/article-draft.md`（Zenn向け草稿）。
- 完了: 競合/応募記事の比較表、独自性を主張しすぎない注意、審査観点と実装の対応、記事構成と再現手順・制限の草稿。
- **2026-12-03**: いいね付き記事型に構成改訂（完成形→持ち帰り表→失敗→仕組み→再現）。Fly mock 公開 URL を草稿へ反映。
- **2026-12-04**: 応募記事3本の型（結論先出し・失敗物語・数字の条件）と自然日本語指針を反映し `article-draft.md` を文体改訂。持ち帰りは番号リスト化、著者メモを本文末へ分離。事実・未検証プレースホルダは変更なし。
- **2026-12-04**: 記事推敲スキル `.claude/skills/polish-zenn-article/` を追加（明晰→応募型→リズム。AGENTS / release-check から参照）。
- **残り（所有者）**: 30〜60秒デモ収録、実AmiVoiceで10種以上の発話・時間切れ・明示終了を EVIDENCE に記録、記事の埋め込みと公開前チェックリスト。追加実APIは再許可が必要。
- 次: デモ許可が出たら収録手順を支援。並行して TASK-016。

### Fly 公開準備（TASK-013 関連）— PARTIAL（2026-12-03）
- 要件 / AC: AC-CT-003（試せるURL）、AC-SEC-003 の公開面（HTTPS）。
- 変更: `fly.toml`、`docs/ops/FLY_DEPLOY.md`、README / `.env.example` / RELEASE / EVIDENCE / article-draft。
- 実行: `fly apps create` → mock デプロイ → 所有者許可後に secrets で AmiVoice 有効化 → `curl /api/health` = `amivoice` / ホーム 200。`fly scale count 1`。キーは secrets のみ（チャット・Git 非掲載）。
- **2026-12-03 改名**: `voice-canvas` は使用済みのため `voice-canvas-app` を新規作成し、同じイメージと AmiVoice secrets で再デプロイ。health=`amivoice` / ホーム 200。`fly scale count 1`。旧アプリはマシン 0。
- URL: https://voice-canvas-app.fly.dev/
- 残り: ブラウザでの音声1ゲーム通し確認、デモ動画、プレイテスト、Zenn/応募。

### UX — プレイ前導線の簡素化（2026-12-01）— DONE
- 要件 / AC: REQ-UI-001（S01〜S03維持）、AC-UI-003-01（初回チュートリアル・同意省略不可）、ADR-010（開始前非送信）。
- 変更: Home/HowTo に「すぐ遊ぶ」（既定 Classic/Normal/60秒）と同意。設定は任意。Ready は準備完了で自動開始。BEGIN を IDLE/ERROR からも許可。
- 変更ファイル: `frontend/src/app/{App.tsx,screens/{Home,HowTo,Ready,Settings}Screen.tsx}`、`features/game/reducer.ts`、`frontend/tests/{howto-screen,game-reducer}.test.*`、`e2e/tests/{classic,voice}.spec.ts`、`docs/{TASKS,specs/UI,HANDOFF}.md`
- 実行コマンドと結果:
  - `frontend: typecheck` 成功 / `npm test` **275 passed** / `build` 成功
  - `e2e: npx playwright test` **9 passed**
  - `validate_specs.py` PASS
- 未検証: 実機での体感（初回/2回目の導線）。TASK-016 のプレイテストで確認。
- **追記（2026-12-03）**: ホーム「設定」→「条件を選ぶ」。S02 見出し・「この条件で進む」・戻り「条件選択に戻る」を揃える。結果バッジ低スコア「また挑戦！」→「残念！」。

### UX — 文言（条件を選ぶ / 残念！）（2026-12-03）— DONE
- 要件 / AC: REQ-UI-001（導線ラベル）、AC-UI-001-01（結果画面）。
- 変更: Home / HowTo / Settings / Result / Error の表示文言。単体・E2E・UI.md / README / HANDOFF / article-draft。

### TASK-010 — DONE
- 要件 / AC: AC-GM-001-01（Classic維持）、AC-GM-001-02（Full Blind）、REQ-GM-002（観察時間5〜60・5秒刻み）、REQ-UI-002（Blind中の非表示）、GAME 3.1/3.2/11（OBSERVING）。
- 変更: Practice / Memory / Full Blind を設定から選択可。Memory系は READY→OBSERVING→描画。観察中は録音しない。描画中の表示制御をモード別に適用。すぐ遊ぶは引き続き Classic。
- 変更ファイル: `frontend/src/features/game/{config,types,reducer,useGame}.ts`、`app/{App.tsx,screens/{Settings,Play,Observe,Result}Screen.tsx}`、`styles/global.css`、`frontend/tests/{game-config,game-reducer,play-screen}.test.*`、`e2e/tests/classic.spec.ts`、`docs/{TASKS,ACCEPTANCE,HANDOFF,specs/UI}.md`
- 実行コマンドと結果:
  - `frontend: typecheck` 成功 / `npm test` **286 passed** / `build` 成功
  - `e2e: npx playwright test` **11 passed**（Full Blind・Practice 追加）
  - `validate_specs.py` PASS
- 未検証: Memory の実機通し、観察中タブ切替の体感（当時）。Hard/Expert は TASK-011 で追加。

### TASK-011 — DONE
- 要件 / AC: AC-ST-001-02（20問・6/6/5/3）、AC-ST-002-01（全発話列で100点）。
- 変更: Easy+1・Normal+4・Hard5・Expert3 を発話列先行で生成（`scripts/build-stages-from-commands.mts`）。
- ステージ: icecream / ship·train·gift·windmill / amusement·park·harbor·animal·camp / city·spacebase·factory。
- 実行: `frontend` typecheck / **313 passed** / build 成功（全20再現含む）。

### fix — CI E2E（文言・音声スコア）（2026-12-02）— DONE
- 症状: CI #5 で classic 2件・voice 1件失敗。
- 原因: Blind文言を「結果発表まで非表示」に変えたが E2E が旧「最後まで見えません」を要求。voice はおまかせお題＋固定発話で0点になりうるのに非0を要求。
- 変更: `e2e/tests/{classic,voice}.spec.ts`
- 実行: `cd e2e && npx playwright test tests/classic.spec.ts tests/voice.spec.ts` **11 passed**。

### UX — 全お題シルエット包括見直し（2026-12-02）— DONE
- 症状: お題名と図形の見え方が食い違い「サンプルがいまいち」。
- 変更: 全20ステージの発話列をシルエット方針で改訂し再生成（積み上げ・名前付き相対、四隅装飾の抑制）。船／電車／プレゼント箱の改善を維持・統合。結果見出しは「結果」、お題名は補足表示。
- 変更ファイル: `frontend/scripts/build-stages-from-commands.mts`、`frontend/src/data/stages/*.json`、`frontend/tests/fixtures/stages/*.commands.json`、`docs/{TASKS,specs/STAGES,specs/DRAWING}.md` ほか
- 実行: `npx vite-node scripts/build-stages-from-commands.mts` 全20 ok（self-score 100）／ `frontend` typecheck / **318 passed**。実機体感 NOT_RUN。

### ブランディング — 表示名を Voice Canvas に（2026-12-02）— DONE
- 理由: 既存の The Blind Canvas Project（blindcanvasproject.com）との混同・配慮リスク回避。SPECの「仮称の公開前確認」。
- 変更: 表示名 `Voice Canvas`（`frontend/src/brand.ts`）。UI・共有PNG・index.html・主要docs。Homeヒーローをコンパクトなキービジュアルに縮小。
- 維持: リポジトリ／npm・Docker・logger・localStorage キーは当面 `blind-canvas` / `blind_canvas`。
- 実行: `frontend` typecheck / **318 passed**。

### UX — Fun演出（結果リビール・フィードバック）（2026-12-02）— DONE
- 目的: PRODUCT の Fun & Enjoyable / UI の Playful。Blind・色のみ区別禁止・reduced-motion を維持。
- 変更: 結果の同時リビール＋スコアカウントアップ＋内訳の段階表示。反映/拒否の短い pop/shake。Blind パネルのパルス、認識中ドット、Home/ブランドの軽い入場、マイク SVG アイコン。背景に薄いグラデ。
- 追記: Homeヒーローイラスト、ブランドマーク、ボタン／結果の操作アイコン、Blindパネル用イラスト、スコアバッジ。外部画像なし（オリジナルSVG）。
- 追記（フィードバック）: ①BrandMarkをキャンバス＋丸のシンプル形に。②電車ステージを車体／窓／下の車輪／先頭灯に再生成（見え方改善）。③Blindパネルから誤解を招くマイク装飾を削除し「結果発表まで非表示」と明示。④船を帆船シルエット（船体・船室・マスト・白帆・赤旗）に再生成。波の丸は削除。
- 変更ファイル: `frontend/src/{styles/global.css,components/Icons.tsx,app/App.tsx,app/screens/{Result,Play,Home}Screen.tsx,data/stages/{train,ship}-01.json}`、`frontend/{scripts/build-stages-from-commands.mts,tests/...}`、`docs/TASKS.md`
- 実行: `frontend` typecheck / **318 passed**。実機体感 NOT_RUN。

### UX — Classic準備画面チラつき回避（2026-12-02）— DONE
- 要件 / AC: REQ-UI-001（S03維持）、ADR-010（開始前非送信・説明再掲）、すぐ遊ぶ自動開始。
- 症状: 「すぐ遊ぶ」後に Ready（マイク準備）画面が一瞬挟まる。
- 変更: Classic/Practice は PREPARING/READY でも Play レイアウトを出し、準備ステータス＋送信前説明を内包。Memory系のみ従来の Ready 画面。
- 変更ファイル: `frontend/src/app/{App.tsx,screens/PlayScreen.tsx}`、`frontend/tests/play-screen.test.tsx`、`docs/{TASKS,specs/UI}.md`
- 実行: `frontend` typecheck / **318 passed**（Fun演出と合算）。E2E・実機体感は NOT_RUN。
- 次: 所有者の実機確認。必要なら E2E。

### TASK-016 — IN_PROGRESS（キット）
- 追加: `docs/playtest/{PLAYTEST_GUIDE,SHEET}.md`。EVIDENCE からリンク。
- 残り: 第三者の実施・集計・重大阻害の修正再検証（所有者）。

### TASK-017 — IN_PROGRESS
- 追加: `docs/DEMO_CHECKLIST.md`、記事草稿を4モード・20問・すぐ遊ぶ導線に更新。
- **2026-12-04**: 記事草稿を応募記事型＋自然日本語で改訂（上記 TASK-017 記録参照）。
- 残り: デモ収録・人の声10種表（所有者。課金あり）。

### TASK-013 — IN_PROGRESS（ゲート）
- 追加: `docs/RELEASE_CHECKLIST.md`。現状 **BLOCKED**（プレイテスト・デモ・一部実機）。
- 残り: 所有者承認後のデプロイ・Zenn公開・応募。push/課金は再確認のうえ実行。

## 実行記録テンプレート
- Task / Status: TODO | IN_PROGRESS | BLOCKED | DONE
- 要件 / AC:
- 変更ファイル:
- 実行コマンドと結果:
- 未検証事項 / 次の作業:

## 14. 開発ロードマップ

締切が2026-12-16であることを踏まえた作業順序。日数は目安であり、開発完了の保証ではない。

| Phase | 内容 | 完了条件 |
|---|---|---|
| 0 | リポジトリ、起動手順、型、mockとテスト基盤 | README通り起動 |
| 1 | ゲーム画面・SVG・状態管理・Classic | mock入力から結果画面まで通る |
| 2 | コマンド辞書、修正、採点 | 主要単体テストが成功 |
| 3 | AmiVoice中継とAudioWorklet | 実音声で1ゲーム完了 |
| 4 | P0の5問・チュートリアル・共有、余裕があれば残り3モードと20問 | P0のAC通過、P1は実装分のみ |
| 5 | モバイル、障害処理、セキュリティ、第三者検証 | 実機・公開前テストと体験評価 |
| 6 | 公開、デモ録画、Zenn記事、応募 | 公開URL・再現可能な記事・応募確認 |
| 7 | 成果確認 | KPI観測・公式結果記録 |

時間が不足する場合は、追加モード・ステージ拡張・履歴・利用計測などP1以降を延期する。実API連携・Classic・採点・終了処理を優先し、未完成モードは明示的に公開対象から外す。
