# Blind Canvas — AI開発スターターキット v0.3.0

Don't draw. Just talk.

これは仕様・Rules・Skills・契約のスターターキット。アプリのコードはまだ未生成で、起動可能なゲームではありません。

## 最初の開発

1. ZIPを展開し、このディレクトリをプロジェクトルートとして開く。既存リポジトリへ導入する場合は差分を確認してからマージ。
2. 必要なら `git init`。Cursor Agentでこのルートを開く（Claude APIのクレジット不要）。Claude Code利用可能なら併用してよい。
3. `START_HERE.md` の初期実装プロンプトを貼る。Phase 0〜2のmock縦切りを作る。
4. 既存実装がある場合は先に引き継ぎレビューを行う。ルール/Skillsの認識を確認。P0優先でTASKSの依存順に進める。
5. APIキーは必要時にローカル `.env` に設定。実API呼び出しの前に許可し、料金を確認する。

## 仕様・進捗
- [目的・成功指標](docs/PRODUCT.md)
- [コンテスト・体験検証](docs/specs/CONTEST.md)
- [成果記録](docs/EVIDENCE.md)
- [仕様の入口](docs/SPEC.md)
- [実装タスク](docs/TASKS.md)
- [検証](docs/ACCEPTANCE.md)
- [仕様更新の履歴](docs/CHANGELOG.md)
- [開始用プロンプト](START_HERE.md)

Claude CodeはCLAUDE.mdのimport、CursorはAGENTS.mdとScoped Rulesを使用。Skillsは `.claude/skills/` に一元化。認識されない場合はSKILL.mdを明示参照する。User Rulesは任意で `docs/CURSOR_USER_RULES.md` を手動設定。ユーザー環境は変更していない。

## 仕様キットの検証
`python -m pip install jsonschema pyyaml` を必要に応じて仮想環境で実行し、`python scripts/validate_specs.py` を実行する。これは仕様ファイルの静的検証のみ。アプリのテストはTASK-001以降に整備する。

## 公式資料
- https://cursor.com/docs/rules
- https://cursor.com/docs/skills
- https://code.claude.com/docs/en/memory
- https://code.claude.com/docs/en/skills
- https://docs.amivoice.com/llms.txt
