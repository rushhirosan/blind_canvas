# 用語集

| 日本語 | コード名 | 定義 |
|---|---|---|
| お題 | Stage | 再現対象の図形データ |
| 正解画像 | Target | StageのSVG表示 |
| 作品 | Artwork | プレイヤーの図形配列 |
| 図形 | Shape | 型付き描画要素 |
| 命令 | Command | 音声から解析した操作 |
| 観察 | OBSERVING | 正解を記憶する期間 |
| 描画 | PLAYING | 音声操作期間 |
| 終了待ち | FINALIZING | 既送信音声の確定待ち |
| 途中認識 | partial | 表示専用 |
| 確定認識 | final | コマンド解析対象 |
| セグメントID | segmentId | 接続内の発話識別子 |
| セッションID | sessionId | ゲーム単位の識別子 |
| スコア | Score | 0〜100の再現得点 |
| Mock | MockSpeechAdapter | APIなしのテスト入力 |
| 実API | AmiVoiceSpeechAdapter | 本番音声入力 |
