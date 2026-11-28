# 機械可読契約

- stage.schema.json: ステージJSONの形・型・範囲・難易度別個数。
- speech.schema.json: 自アプリのWS JSONのみ。$defs/clientMessage と serverMessage を方向別に検証する。AmiVoiceの上流wire protocolではない。
- バイナリPCM、状態・送信速度・境界、円のw=h、ID一意、再現可能性などはJSON Schemaだけでは検証できないのでアプリ側テストで保証する。
- JSON Schema Draft 2020-12。変更は承認後に型・fixture・テストと同時反映する。
