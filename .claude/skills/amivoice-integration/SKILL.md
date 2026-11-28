---
name: amivoice-integration
description: AmiVoice API、音声キャプチャ、WebSocket、認識イベント処理の実装と修正に使用する。
---

# amivoice-integration

共通ルールはルートAGENTS.mdを参照。

## 手順

1. SPEECH、SECURITY、contractsを読む。
2. https://docs.amivoice.com/llms.txt と公式WebSocket・音声形式・認証・ログ保存仕様を照合し、参照日を記録。
3. fake上流で開始・p・U/A・終了・異常を検証。内部のJSON契約と上流wire protocolを区別。
4. AudioWorkletの実サンプルレートから16kHz変換を検証。開始前と期限後に送信しない。
5. partialは描画しない。finalの重複・古い接続・終了競合をテスト。
6. Origin、予算、秘密情報、接続解放を確認。
7. 実API試験は明示許可を得てから。実行量を記録。mockと実APIの結果を区別。
