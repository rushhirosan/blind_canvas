# Evidence — 体験検証・応募・成果記録

初期状態からの更新: 2026-12-01。記入欄は実測結果のみ。詳細は PRODUCT / CONTEST。

## 競合・応募記事比較

調査日: 2026-12-01。比較対象の完全性は保証しない（REQ-CT-001）。世界初・競合ゼロは主張しない。

| 確認日 | 製品/記事・URL | 類似点 | 差別化 | 未確認事項 |
|---|---|---|---|---|
| 2026-12-01 | [Zennfes Autumn 2026 AmiVoice テーマ応募一覧](https://zenn.dev/contests/zennfes-autumn-2026-amivoice?tab=articles) | いずれも AmiVoice API 利用の技術記事。文字起こし・字幕・辞書・エージェント連携が多い | Voice Canvas（旧 Blind Canvas）は**ゲーム核心が音声**。作品を最後まで隠し、型付きコマンド＋Hungarian採点で「伝えたつもり」とのギャップを楽しむ。応募一覧時点で同趣旨の音声図形ゲーム記事は見当たらない。名称は The Blind Canvas Project（視覚障害啓発）との混同回避のため変更 | 締切までの新規応募の増加。審査側の部門判定 |
| 2026-12-01 | [音読コーチ（Spring 2026例）](https://zenn.dev/krishna_data/articles/897d73700e62fc) | AmiVoice + 採点、nolog、キーをサーバのみ | 同期HTTP・正解文との比較・LLM講評。本作品は WebSocket 逐次・図形コマンド・Blind UI | 日常部門内での遊び系との比較は締切直前に再確認 |
| 2026-12-01 | [Voice Maze (jev-maze)](https://github.com/tenkoh/jev-maze) | 声で遊ぶ Web ゲーム、短時間プレイ | Web Speech API + LLM で迷路操作。本作品は AmiVoice 中継・構造化コマンド・正解との採点 | 商用デプロイ状況の継続 |
| 2026-12-01 | [SayDraw](https://saydraw.com/ja/) | 声から絵 | 生成AIぬりえ。本作品は画像生成せず、限られた図形語彙で再現するパズル | 技術スタック詳細は未確認 |
| 2026-12-01 | Voice Draw（iOS、音量で線幅） | 「声で描く」という表現 | 音量→ブラシ。言語コマンドではない | 現行の公開状況 |

### 審査観点メモ（AC-CT-001-01）

| 観点 | 根拠（実装・実験） | 記事草稿への載せ方 |
|---|---|---|
| 独自性 | Blind中は作品非表示、確定(final)のみ適用、辞書外は推測しない、Hungarian採点 | 「なぜ見えないか」「なぜ逐次をそのまま図形にしないか」 |
| 技術的有益性 | AudioWorklet 16kHz、中継の Origin/予算制限、nolog、型付きパーサー | 構成図・契約・失敗例（合成音声の誤認識） |
| 再現性 | README 起動手順、mock E2E、ステージ再現テスト、Docker | 手順・コマンド・制約を記事末に |

## 第三者プレイテスト（匿名、同意済みのみ）

手順・記録用紙: [playtest/PLAYTEST_GUIDE.md](playtest/PLAYTEST_GUIDE.md) / [playtest/SHEET.md](playtest/SHEET.md)

| 実施日 | 参加人数 | 初回完了数 | 面白さ中央値/5 | 再挑戦人数 | 重大阻害要因 | 対応・再検証 |
|---|---:|---:|---:|---:|---|---|
| — | — | — | — | — | NOT_RUN（キット用意済み。実施は所有者） | — |

自由記述は匿名化し、本人の許可なく公表しない。

## 技術的な知見・審査観点

| 観点 | 実測・証拠へのリンク | 判定 | 残課題 |
|---|---|---|---|
| 記事の再現性 | [article-draft.md](article-draft.md)、README | 草稿あり | 公開URL・読者による再現確認は TASK-013 |
| 技術的有益性 | TASK-007〜009 記録、HANDOFF | 実装・合成音声実測あり | 人の声10種の体系記録は所有者デモ待ち |
| 独自性 | 上表の比較 | 調査済み（完全性非保証） | 締切前に応募一覧を再確認 |
| AmiVoice実API精度・遅延・失敗例 | TASK-009（合成音声・基本実マイク） | 一部 | 10種類発話・時間切れ・明示終了の実プレイ記録は NOT_RUN |

## 公開・応募

- デモURL: https://voice-canvas-app.fly.dev/ （2026-12-03。`voice-canvas` は使用済みのためこの名前。AmiVoice 有効。health=`amivoice` / ホーム 200。マイク通しプレイの体系記録は未）
- 記事URL: 未公開（草稿: [article-draft.md](article-draft.md)。文体・構成改訂 2026-12-04）
- Fly 手順: [ops/FLY_DEPLOY.md](ops/FLY_DEPLOY.md)
- 公開ゲート: [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) → 現状 BLOCKED（プレイテスト・デモ動画・実機の一部・Zenn/応募承認）
- 応募日時・テーマ・確認証拠: 未応募
- 所有者承認: Fly AmiVoice 有効化は許可済み（2026-12-03）。Zenn 公開は未

## KPI観測ログ

| 観測日時 (JST) | 観測時点 | KPI-ID | 実測値/状態 | URL・方法・母数 |
|---|---|---|---|---|
| — | 結果発表 | KPI-01 | PENDING | — |
| — | 公開後 | KPI-02 | UNMEASURED | — |
| — | 公開後 | KPI-03 | UNMEASURED | — |
| — | 公開後 | KPI-04 | UNMEASURED | — |
| — | 公開後 | KPI-05 | UNMEASURED | — |
| — | 公開前 | KPI-06 | NOT_RUN | — |

公開後7日・締切・結果発表の観測値は上書きせず追記。再挑戦率は対象母数と観測期間を併記。結果発表後に振り返りを追加する。
