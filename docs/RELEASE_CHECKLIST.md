# 公開前ゲート（TASK-013 / release-check）

判定: PASS / FAIL / NOT_RUN / BLOCKED。公開・push・応募・課金は所有者の明示承認後のみ。  
更新日: 2026-12-01。

## 1. 自動検証

| 項目 | 結果 | メモ |
|---|---|---|
| `frontend` typecheck / test / build | PASS（313 tests, 2026-12-01） | TASK-011 後 |
| `backend` pytest | PASS（106） | `.venv/bin/python -m pytest` |
| `e2e` Playwright | PASS（11） | |
| `scripts/validate_specs.py` | PASS | |

## 2. セキュリティ・予算（SECURITY）

| 項目 | 結果 | メモ |
|---|---|---|
| APIキーがフロント・Git・ログに無い | PASS（実装・過去検査） | 公開直前に再検査 |
| Origin 許可リスト | 要設定 | 本番 Origin を `ALLOWED_ORIGINS` に |
| 日次予算・同時接続・レート | PASS（実装・単体） | |
| nolog URL | PASS | ADR-010 |
| 開始前に音声非送信 | PASS | AC-SP-002-02 |
| 同意省略不可 | PASS | Home/HowTo/Settings |

## 3. 体験・コンテスト

| 項目 | 結果 | メモ |
|---|---|---|
| 競合比較・審査観点 | PASS（草稿） | EVIDENCE / article-draft |
| 第三者プレイテスト | NOT_RUN | [playtest/](playtest/PLAYTEST_GUIDE.md) 用意済み |
| デモ 30〜60秒 | NOT_RUN | [DEMO_CHECKLIST.md](DEMO_CHECKLIST.md) |
| 実音声10種・時間切れ・明示終了 | NOT_RUN | 同上 |
| 記事再現手順 | PASS（草稿） | mock / Docker 手順あり |
| PNG共有 | PASS（実装） | 実機 Share は NOT_RUN |

## 4. 実機・本番

| 項目 | 結果 | メモ |
|---|---|---|
| Desktop Chrome | PASS（開発・E2E） | |
| iOS Safari | NOT_RUN | |
| Android Chrome | NOT_RUN | |
| マイクインジケータ消灯 | NOT_RUN | |
| Docker イメージビルド | NOT_RUN | 本機に docker 無しの報告あり |
| 本番 HTTPS WebSocket | NOT_RUN | |

## 5. 公開判断

**現状: BLOCKED（公開不可）**

理由:
1. 第三者プレイテスト未実施（REQ-CT-002）
2. デモ動画・人の声10種未記録（REQ-CT-003）
3. 本番 HTTPS / 実機の一部 NOT_RUN
4. 所有者の公開・応募承認が未取得

### 公開承認後の手順（実行は許可後）

1. 本番環境変数設定（キーは実行時のみ。イメージに焼かない）
2. デプロイ → デモURLを EVIDENCE / 記事へ
3. Zenn 記事公開
4. コンテスト応募ボタン → 応募確認を EVIDENCE に記録
5. KPI 観測開始（手動）

### 所有者への確認事項（承認時）

- [ ] 公開ビルドにテキスト入力（mock）UIを残すか
- [ ] リポジトリを公開するか
- [ ] デプロイ先（Fly.io 等）とドメイン
- [ ] push してよいか
