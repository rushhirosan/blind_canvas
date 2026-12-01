# Voice Canvas — 仕様索引 v0.3.0
（リポジトリ名は当面 blind-canvas）

- 更新日: 2026-11-27 / スターターキット（実装状態は実リポジトリで確認）
- 対象: Cursor単独 または Claude Code → Cursor / Zennfes AmiVoice 日常部門
- 旧版は `archive/BlindCanvas_SPEC_v0.1.0.md`（参照専用）。本版が正本。

## 0. 目的・成功条件

最上位の目的はAmiVoice日常部門での受賞と、独創的な体験の発信・第三者の反響。 [PRODUCT.md](PRODUCT.md) を先に読む。技術ACと外部成果は別管理。

## 1. プロダクト概要

### 1.1 コンセプト

**Don't draw. Just talk.**

描かないお絵描きゲーム。お題の絵を観察し、図形・色・位置・大きさを言葉だけで指示して再現する。Blind モードでは描画中の作品が見えず、最後に正解と自分の作品を比較してスコアを得る。

### 1.2 解決する課題 / 提供価値

- 頭の中のイメージと言葉で伝えた結果とのギャップを楽しむ。
- 言語化・空間認識・記憶を、短時間のゲームとして楽しめる。
- 絵を描く技術や手先の器用さを要求しない。
- 結果を友人と比較・共有したくなる体験を作る。

### 1.3 設計原則

1. 音声が主役。AmiVoice API を実際の描画入力に使う。
2. 画像生成 AI は使用しない。決定的な図形描画エンジンを使用する。
3. プレイヤーが指定していない図形や位置を、お題から推測・補完しない。
4. 失敗した絵も面白い。認識・操作ミスを理不尽な失点にしない。
5. 1ゲームは標準設定で約1〜2分。登録不要ですぐ遊べる。
6. MVP では日本語、1人プレイ、Web アプリを対象とする。

## 2. スコープと優先順位

| 優先度 | 機能 | 内容 |
|---|---|---|
| P0 | Classic | 正解画像は表示、描画キャンバスは非表示 |
| P1 | Practice | 正解画像と描画キャンバスの両方を表示 |
| P1 | Memory | 最初だけ正解画像を表示、描画キャンバスは表示 |
| P1 | Full Blind | 最初だけ正解画像を表示、描画キャンバスは非表示 |
| P0 | ゲーム設定 | Classicの難易度・描画時間（既存範囲） |
| P1 | 観察時間・モード設定 | 残り3モードで使用する観察時間設定 |
| P0 | 音声認識 | AmiVoice WebSocket 連携、途中・確定結果の区別 |
| P0 | 描画 | SVG、4種の図形、色、位置、サイズ、修正・取り消し |
| P0 | 採点 | 図形マッチング、位置・形・色・サイズの採点 |
| P0 | お題 | 初回Easyを含む5ステージ以上（Easy/Normal各1以上） |
| P1 | お題拡張 | 合計20ステージ、従来の難易度別内訳 |
| P0 | 結果画面 | 正解と作品の比較、内訳、再挑戦 |
| P0 | 開発用入力 | APIキーなしで動く mock、テキスト入力テスト（開発・テスト用） |
| P0 | 入力方法の既定 | 公開版の既定は音声（マイク）。サーバが音声非対応のときだけテキスト入力（練習・開発用と明示）。開始操作前は音声を送信しない（ADR-010） |
| P1 | ローカル履歴 | 自己ベスト、結果の保存・削除 |
| P0 | 結果共有 | 正解画像を含めない結果カードのPNG出力、手動共有 |
| P0 | 初回チュートリアル | 音声例・ルール・開始導線 |
| P0 | 体験検証・競合比較 | 第三者テスト・審査観点の根拠 |
| P0 | 記事・デモ・応募 | 実API実演・再現手順・提出確認 |
| P1 | 利用計測 | 承認後のみ匿名の利用者・再挑戦の概算 |
| P2 | Daily Challenge | 固定ルールの毎日のお題 |
| P2 | 対戦・ランキング | 同じお題・設定で競う、サーバ側検証 |
| P2 | 英語、多言語 | 認識エンジン・コマンド辞書を言語別に追加 |

P0を応募版のリリース条件とし、P1の機能要件は削除せず実装時に適用する。P1未実装のモード・ステージは選択不可とし、未完成UIを公開しない。従来の4モード・20問は拡張版の目標。

MVP 対象外: ユーザー認証、DB、課金、オンライン対戦、生成AIによる描画、自由曲線、画像アップロード、公開ユーザー作成ステージ。

## 正本の参照先

| 領域 | 正本 |
|---|---|
| 目的・成果 | [PRODUCT](PRODUCT.md) |
| 応募・体験検証 | [CONTEST](specs/CONTEST.md) |
| 証拠・成果ログ | [EVIDENCE](EVIDENCE.md) |
| ゲーム・状態 | [GAME](specs/GAME.md) |
| 図形 | [DRAWING](specs/DRAWING.md) |
| コマンド | [COMMANDS](specs/COMMANDS.md) |
| 採点 | [SCORING](specs/SCORING.md) |
| ステージ | [STAGES](specs/STAGES.md) |
| 音声 | [SPEECH](specs/SPEECH.md) |
| UI | [UI](specs/UI.md) |
| 安全・予算 | [SECURITY](specs/SECURITY.md) |
| 設計 | [ARCHITECTURE](ARCHITECTURE.md) |
| 契約 | [contracts](../contracts/README.md) |
| テスト | [ACCEPTANCE](ACCEPTANCE.md) |
| 進捗 | [TASKS](TASKS.md) |
| 語彙 | [GLOSSARY](GLOSSARY.md) |
| 判断 | [ADR](adr/README.md) |

## 規範
MUST/MUST NOTは必須/禁止、SHOULDは合理的な理由を記録した場合のみ逸脱可、MAYは任意。P0/P1/P2は実装優先順位であり、強制度とは別。詳細仕様中の必須・禁止・数値制約も規範とする。各要件IDは再利用せず、対応するACをテスト名またはコメントに付す。
仕様間に矛盾があれば勝手に決めず、差分・修正案を提示する。承認済み変更だけを仕様・契約・テスト・ADRへ同時反映する。

## 16. コンテスト向けの見せ方

- 30〜60秒のデモ: 正解を見せる → 発話 → 隠されたキャンバス → 予想外の絵とスコア。
- 技術の見どころ: リアルタイム音声認識、確定結果のみを反映する制御、自然言語から型付きコマンドへの変換、最適二部マッチングによる採点。
- 比較するポイント: 手描きではない、画像生成AIでもない、音声による言語化ゲーム。
- 認識ミスや曖昧な発話の処理、遅延実測、試行錯誤も記事に含める。
- 公開ページに音声送信先とプライバシー説明を明記。第三者の画像・音源は原則使用しない。

## 17. 仕様上の未決定事項・リスク

| 項目 | 現時点の判断 / 検証事項 |
|---|---|
| 初期設定 | Classic・60秒・5個程度。プレイテストで調整 |
| コマンドの自然さ | ルールベースを選定。自由会話の完全理解は対象外 |
| 採点 | 重みは仮説。ユーザーが納得できるかを実際に試す |
| 描画順 | MVP採点では未評価。重なりの多いお題を避ける |
| 認識精度 | 実音声・API契約の検証が必要。必要ならユーザー辞書を検討 |
| API利用料 | 契約・無料枠・ログ保存なし設定の最新条件を公開前に確認 |
| iOS Safari | マイク、AudioWorklet、WebSocketの実機動作未確認 |
| デプロイ | Fly.ioは候補。WebSocket接続継続や同時接続の検証が必要 |
| 回転文法・複数命令 | **保留**（2026-11-28所有者決定）。現状は回転なし・1確定発話=1命令。第三者プレイテストで必要性を判断（ADR-010） |
| 上流のログ保存 | **nolog維持**（ADR-010）。単価はログ保存ありより高い（0.04125 vs 0.0275円/秒） |
| 名称 | 表示名は **Voice Canvas**（旧仮称 Blind Canvas。既存の The Blind Canvas Project との混同回避）。リポジトリ／パッケージIDは当面 `blind-canvas` のまま |
| 収益化 | コンテスト優先。継続率・市場需要は未検証 |

## 18. 公式参考資料

2026-11-26 時点の設計調査で参照。実装時に最新版と照合する。

- [AmiVoice AI向け仕様索引 (llms.txt)](https://docs.amivoice.com/llms.txt)
- [生成AIを利用した開発](https://docs.amivoice.com/amivoice-api/manual/development-with-generative-ai)
- [AmiVoice API リファレンス](https://docs.amivoice.com/amivoice-api/reference/)
- [WebSocket インタフェース](https://docs.amivoice.com/amivoice-api/manual/websocket-interface/)
- [コマンドと応答](https://docs.amivoice.com/amivoice-api/manual/websocket-interface-command-and-response)
- [音声フォーマット](https://docs.amivoice.com/amivoice-api/manual/audio-format/)
- [ログ保存](https://docs.amivoice.com/amivoice-api/manual/log-retention)
- [価格](https://acp.amivoice.com/amivoice_api/price/)
- [Zennfes Autumn 2026 AmiVoice コンテスト](https://zenn.dev/contests/zennfes-autumn-2026-amivoice)
