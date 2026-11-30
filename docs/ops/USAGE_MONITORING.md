# 使用量監視手順（TASK-012）

目的: AmiVoice 課金とアプリ側上限を、秘密情報を残さず監視する。公開前ゲート（REQ-SEC-003）の一部。

## アプリ側（中継サーバ）

- ログ名前空間: `blind_canvas.relay`
- 出すもの: セッション開始/終了、状態、close_code、音声秒数、final 数
- **出さないもの**: APIキー、生音声、全文文字起こし、個人を特定できる発話内容
- 日次上限: `DAILY_AUDIO_SECONDS_LIMIT`（既定 1800 秒 / UTC 日）
- 接続制限: IP あたり同時1・全体5・10ゲーム/時（`TRUST_PROXY=1` 時のみ X-Forwarded-For 先頭をIPに使う）

確認コマンド例（ローカル）:

```bash
# バックエンド起動ログを追う（値にキーが混ざっていないこと）
cd backend && . .venv/bin/activate
uvicorn app.main:app --port 8000 --env-file .env 2>&1 | tee /tmp/blind-canvas-relay.log
grep blind_canvas /tmp/blind-canvas-relay.log
```

## AmiVoice ダッシュボード（所有者）

1. https://acp.amivoice.com/ にログイン
2. 使用秒数・クーポン適用範囲・有効期限を確認
3. アプリの送信秒数ログと突合（完全一致は求めない。無音非課金のためアプリ側の方が大きめになりうる）
4. 突合結果をチャットや私有メモに残し、リポジトリには金額・キーを書かない

## 上限超過時の案内

- アプリは `BUDGET_EXCEEDED` / 接続拒否でゲーム開始を止める
- UI: テキスト入力（練習・開発用）または翌日再試行を案内（SECURITY.md）
