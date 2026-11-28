---
name: review-spec
description: ClaudeからCursorへの引き継ぎ、仕様漏れや仕様逸脱のレビューに使用する。
---

# review-spec

共通ルールはルートAGENTS.mdを参照。

## 手順

1. PRODUCT、SPEC、TASKSを読み、目的・優先度・対象の要件とACを特定する。
2. 実装・テスト・契約との対応を確認する。必要な読み取り・安全なローカルテストのみ実行する。
3. 要件ID / 実装パス / テストパス / 判定 / 根拠 / 修正案 を報告する。
4. 判定はPASS/PARTIAL/FAIL/MISSING/UNVERIFIED。未検証をPASSにしない。
5. レビューだけではコード・仕様を変更しない。

6. 初回体験・AmiVoiceの必然性・審査観点・公開準備への寄与も確認。KPI未観測は技術FAILと混同しない。
