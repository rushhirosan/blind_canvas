# 開発開始・引き継ぎプロンプト

> **状態（2026-11-28）**: TASK-001〜009は実装済み。再開時は初期実装プロンプトではなく、[docs/HANDOFF.md](docs/HANDOFF.md) と [docs/TASKS.md](docs/TASKS.md) の「引き継ぎ地点」に従い、次のP0（TASK-014 → 015）から進める。下記は初期状態向けの履歴。

## Cursor Agent / Claude Code — 最初の依頼（コピーして貼る）

```text
Voice Canvas（リポジトリ名 blind-canvas）の初期コードベースを実装してください。
まずAGENTS.md、docs/PRODUCT.md、docs/SPEC.md、docs/TASKS.mdを読み、implement-feature Skillに従ってください。
TASK-001〜006（Phase 0〜2）が対象です。関連仕様・AC・契約を確認し、実装計画を示した後、順番に実装を進めてください。
APIキー不要のmockでClassicの1ゲームが完結する状態を目指します。
最上位の目的はAmiVoice日常部門の受賞と、独自の楽しい体験・ユーザーの反響です。P0の品質を優先し、P1を先行しないでください。
各タスクでテストを実行し、TASKS.mdに結果・変更ファイル・未完了事項を残してください。
既存のRules/Skills/仕様を上書きせず、未承認の仕様変更・実API呼び出し・公開は行わないでください。
READMEには実際に確認した起動コマンドを追記してください。
途中終了時は動作可能な地点と次の作業を記録してください。
```

## Cursor — 引き継ぎ時（コピーして貼る）

```text
AGENTS.mdとdocs/PRODUCT.md、docs/SPEC.md、docs/TASKS.mdを確認してください。
.claude/skills/review-spec/SKILL.md に従い、現在のコードと仕様・AC・テストの整合性をレビューしてください。
実装済み・未実装・未検証を区別し、次に着手すべきTASKを提案してください。
レビュー段階ではコードを変更しないでください。
```

レビュー後: `implement-feature Skillに従い、TASK-007を実装してください。`（番号は実際の未完了タスクに合わせる）。Skillsが表示される環境では `/implement-feature` 等でもよい。実API試験は別途許可する。

## v0.2.0で実装を開始済みの場合（上書き前に）

```text
v0.3.0の仕様更新を既存プロジェクトにマージします。
既存コード・進捗・実行記録・ローカル設定・秘密情報を保持してください。
変更されたPRODUCT、SPEC、TASKS、ACCEPTANCE、CONTESTと関連Skillsを確認し、旧版との差分と実装影響をレビューしてください。
既存の実装や完了タスクを消さず、変更された受け入れ条件のみ再検証し、必要なタスクを再オープンしてください。
新しいP0に基づいて次の未完了タスクを提案してください。まずレビューのみでコードは変更しないでください。
```
