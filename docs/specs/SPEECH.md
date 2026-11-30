# SPEECH — 機能仕様 v0.3.0

優先度: P0（原文内のP1/P2は除く）。MUSTは当該機能の必須条件。

## 要件と受け入れ条件

### REQ-SP-001 — 音声アダプター

**MUST:** MockとAmiVoiceを同一インターフェースで実装する。

```gherkin
# AC-SP-001-01
Given APIキー未設定かつmockモード
When テキストを送る
Then finalを生成しゲーム本体のパーサーを通る
```

### REQ-SP-002 — 準備・音声形式

**MUST:** started以降だけ16kHz mono PCMを送信する。

**MUST（ADR-010）:** Ready画面などでマイクが有効でも、ゲーム開始操作とサーバの`started`より前にAmiVoiceへ音声を送信しない。クライアントは`started`まで取得音声を破棄し、サーバは`start`まで上流へ接続せず、`started`前の音声を拒否する。

```gherkin
# AC-SP-002-01
Given サーバがまだstartedを返していない
When 音声チャンクが生成される
Then 上流に音声を送信しない

# AC-SP-002-02 (ADR-010)
Given Ready画面でマイクが有効でゲームを開始していない
When マイク音声が生成される
Then クライアントは音声を破棄しサーバへ送信しない
And サーバは上流へ接続せず、started前に届いた音声を拒否する
```

### REQ-SP-003 — 確定結果

**MUST:** 途中結果を描画せず、同一セッションのsegmentIdを一度だけ適用する。

```gherkin
# AC-SP-003-01
Given 白紙の作品
When partial「中央に赤い丸」を受け取る
Then 図形数は0
When final segmentId=1 を2回受け取る
Then 図形数は1
```

### REQ-SP-004 — 終了

**MUST:** stop後に残りのfinalとendedを処理し、最大5秒で終了する。

```gherkin
# AC-SP-004-01
Given FINALIZING で期限内PCMのfinalが未着
When 5秒以内にfinalとendedが届く
Then final適用後に採点する
```

### REQ-SP-005 — 上流と例外

**MUST:** 公式仕様で確認したプロトコルを用い、失敗・切断で接続を解放する。

```gherkin
# AC-SP-005-01
Given fake上流が開始エラーを返す
When startを処理する
Then startedを返さずerrorを返し接続を解放する
```

## 詳細仕様（v0.1.0より移管）

## 10. AmiVoice API 連携仕様

### 10.1 採用方式

リアルタイム WebSocket を採用。APIキーはバックエンドだけに保持し、ブラウザから直接AmiVoiceへは接続しない。

公式ドキュメントを参照して確認した接続候補:

```text
wss://acp-api.amivoice.com/v1/nolog/
```

末尾の `/` が必須。保存なしのURLを使用する。音声データはサービス処理のため外部送信されるため、録音前にユーザーへ明示する。

### 10.2 音声仕様

- ブラウザ: `navigator.mediaDevices.getUserMedia({audio: true})`。
- AudioWorklet で入力を取得し、実際の AudioContext のサンプリングレートから16kHzにリサンプリング。モノラル、signed PCM 16-bit little endian、ヘッダなし。
- 例: 100ms のチャンク = 1600サンプル = 3200 bytes。小さなチャンクで送信。リサンプリングの位相・余剰サンプルはブロック間で保持する。
- `getUserMedia` のサンプルレート指定だけでは16kHzになったと仮定しない。
- HTTPS（localhostは開発用例外）必須。音声データはディスク・localStorageに保存しない。

### 10.3 AmiVoiceとの通信

公式仕様を実装時に再確認する。以下は確認済みのプロトコル概要であり、APIキーの実値は含めない。

1. FastAPI が上流 WebSocket を開く。
2. 開始コマンド例: `s LSB16K -a-general resultUpdatedInterval=1000 authorization=...`
3. `s` の正常応答を待つ。失敗応答を正常扱いしない。
4. `p` コマンドに従って音声データを送る。バイナリフレーム形式（先頭に p を付ける方式等）は公式リファレンスを確認して実装する。
5. `U` の認識途中結果を UI に通知。`A` の発話確定結果のみコマンド化。必要に応じ S/E を認識状態の表示に使う。空文字は無視。
6. 音声送信終了後に `e` を送り、残りの確定結果と正常終了応答を待つ。
7. 正常応答またはタイムアウト後に接続を解放。

- `A` イベントはアダプターで単調増加の segmentId を割り当て、アプリ内の重複処理を防ぐ。同じ発話文字列の連続入力自体は禁止しない。
- JSON応答のフィールド（text等）、エラー応答、バイナリのエンコードは公式仕様とテストフィクスチャをもとに実装する。
- 発話の終了判定によって確定が遅れることがある。UI に「認識中」「処理中」を明示する。
- ゲーム向け既定: `segmenterProperties="postTime=2500"`（考え中の短い間で区切られにくくする。`AMIVOICE_SEGMENTER_PROPERTIES` で上書き可、空=上流既定550ms）。
- ゲーム語彙の `profileWords` を既定で付与（丸・灰色などが「塩」等に誤認識されにくくする。未設定=既定、空=無効）。
- 一般日本語エンジン `-a-general` を初期候補とする。利用契約・提供状況を実APIで確認する。

### 10.4 自アプリのWebSocket契約

`/ws/speech`（同一オリジン）。以下は Blind Canvas 独自の仕様で、AmiVoice の wire protocol ではない。

| 方向 | 型 | 内容 |
|---|---|---|
| Client → Server | JSON | `{ "type": "prepare" }` : 上流接続準備 |
| Server → Client | JSON | `{ "type": "ready" }` : 認識準備完了 |
| Client → Server | JSON | `{ "type": "start", "drawSeconds": 60 }` : 描画開始 |
| Client → Server | Binary | 生PCM（ヘッダなし） |
| Client → Server | JSON | `{ "type": "stop" }` : 最終認識要求 |
| Server → Client | JSON | `{ "type": "partial", "text": "中央に赤い" }` |
| Server → Client | JSON | `{ "type": "final", "segmentId": 1, "text": "中央に赤い丸" }` |
| Server → Client | JSON | `{ "type": "ended" }` : すべての確定結果送信済み |
| Server → Client | JSON | `{ "type": "error", "code": "UPSTREAM_TIMEOUT", "message": "..." }` |

- `prepare` 時は接続・設定確認を行い、上流認識開始（s）は描画開始直前まで遅らせる。接続アイドル制限に抵触する場合は開始時に再接続する。音声は正常開始応答を受けた後に送る。
- `start` に対しサーバが `{ "type": "started" }` を返した時点で描画タイマーと録音送信を開始。Memory系では観察終了からstartedまで正解を隠して待機表示する。
- サーバはstart前の音声を拒否。上流正常応答までチャンクを送らない。バッファ上限を設定し、輻輳時に無制限に蓄積しない。
- 終了・切断・例外時には双方のWebSocketおよび非同期タスクを確実に解放する。

### 10.5 音声インターフェース抽象化

```ts
interface SpeechAdapter {
  prepare(): Promise<void>;
  start(drawSeconds: number): Promise<void>;
  stop(): Promise<void>;
  dispose(): void;
  onEvent(handler: (event: SpeechEvent) => void): () => void;
}
```

`AmiVoiceSpeechAdapter` と `MockSpeechAdapter` の2種類を実装する。mockはテキスト入力により `final` を生成し、本番と同じパーサー・reducerを通す。公開版に mock を表示する場合は練習/デモと明示し、音声プレイと混同しない。**公開版の既定の入力方法は音声（ADR-010）。mockは開発・テスト用**で、サーバが音声を提供できないときだけテキスト入力にフォールバックする。

## v0.2.0 補足
- SHOULD: 途中認識結果を文字で表示する。MAY: 確定時に効果音を再生する。MUST NOT: 途中結果で作品を変更する。
- 内部JSONの正本は `contracts/speech.schema.json`。方向、状態、バイナリの検証は本書とSECURITY.mdが定義する。`started`も契約に含む。
- segmentIdは接続ごとの正整数。同じIDの再配信を無視するが同一テキストの別発話は許可。上流のイベントを再接続で再送しない。
- 実API検証はユーザー許可後。mock成功は実API成功を意味しない。

## 2026-11-28 所有者決定（ADR-010）
- 公開版の既定入力は音声。mockは開発・テスト用として維持。Ready画面のマイク使用中表示は許容するが、開始前はAmiVoiceへ音声を送信しない（AC-SP-002-02）。
- 上流はnologを維持。回転文法・複数命令は保留（COMMANDS参照）。
- 実装状況: 開始前送信禁止はクライアント・サーバとも実装・テスト済み。**既定入力を音声にするUI変更も実装済み**（TASK-015）。
