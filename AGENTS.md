# Voice Canvas — 共通エージェント指示
（リポジトリ名は当面 blind-canvas）

- 日本語で説明し、コード識別子は英語にする。
- 最初に `docs/PRODUCT.md`、`docs/SPEC.md` と `docs/TASKS.md` を読む。対象タスクの機能仕様・AC・ADR・契約だけを追加で読む。archiveは旧版参照専用。
- React/TypeScript/Vite、FastAPI、SVG、AmiVoice、mock-first。詳細は `docs/ARCHITECTURE.md`。
- MUST: コンテスト受賞・独自の体験・反響という目的への貢献を計画時に確認。P0のClassic体験と安全性・記事を優先し、P1を先行しない。技術ACと成果KPIを混同しない。
- MUST: 要件IDとACを明示し、既存コードとテストを確認して最小変更する。実行した検証結果と未検証事項を正確に報告し、TASKSを更新する。
- MUST NOT: 仕様の独断変更、無関係なリファクタ、画像生成AI/LLM APIの追加、対象画像によるコマンド補完、秘密情報の表示・コミット、未許可の実API呼び出し、テストの弱体化。
- 仕様の矛盾や重大な不明点は変更案を示して承認を得る。機能実装に不要な調査で止まらない。
- 依存ライブラリの追加理由を記録。ファイル削除、公開デプロイ、課金操作、git pushは明示許可を得る。
- 共通技術規約は `docs/ARCHITECTURE.md`、安全要件は `docs/specs/SECURITY.md` を参照。Cursor専用ルールに共通規約を重複させない。
- Skills: `.claude/skills/` の implement-feature, review-spec, fix-bug, amivoice-integration, create-stage, release-check, polish-zenn-article を作業に応じて参照。
- Definition of Done: 対象要件・ACを満たす、関連テストと型チェックを実行、回帰なし、差分と残課題を記録。未検証はDONEにしない。
- 初回はCursor単独でもClaudeでもTASK-001から順に006まで。以後はTASKSの優先度・依存に従う。公開・応募・計測の承認を得て、EVIDENCEへ実測値を記録する。途中で終了する場合はTASKSに再開地点を残す。
