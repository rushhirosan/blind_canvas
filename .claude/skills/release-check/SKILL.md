---
name: release-check
description: 公開前の品質・安全・予算・実機・コンテスト提出確認に使用する。
---

# release-check

共通ルールはルートAGENTS.mdを参照。

## 手順

1. PRODUCT、CONTEST、ACCEPTANCE、SECURITY、TASKS、SPECのP0公開条件を確認。
2. 型検査・単体・統合・E2E・本番ビルドを実行する。未実装や未確認を記録。
3. 秘密情報、Origin、日次予算、接続数、エラー、マイク解放を確認。
4. 実機と実APIの試験結果を確認。未許可なら実行せずBLOCKEDと報告。
5. PASS/FAIL/NOT_RUN/BLOCKEDのチェック結果と公開可否を報告。公開・push・課金は明示許可後のみ。

6. 第三者プレイテスト・審査観点の証拠・実音声デモ・記事再現手順・PNG共有を確認。記事本文の推敲は `polish-zenn-article` を参照。公開承認後に応募確認をEVIDENCEへ記録。
7. 公開後はPRODUCTの時点に従ってKPIを手動観測。未観測の数字・受賞は推測しない。
