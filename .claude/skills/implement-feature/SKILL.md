---
name: implement-feature
description: 要件IDまたはTASK-IDに基づく機能実装・拡張に使用する。
---

# implement-feature

共通ルールはルートAGENTS.mdを参照。

## 手順

1. AGENTS.md、PRODUCT、SPEC、TASKSから目的への貢献・P0/P1・対象と依存を確認。要件・AC・関連契約だけ読む。
2. 現行実装とテストを調査し、変更範囲とテストを計画する。
3. 最小変更で実装。必要なら先に失敗テストを作る。
4. 関連テスト・型検査を実行。ACと差分を照合する。
5. TASKSに状態・変更・コマンド・結果・残課題を記録する。
