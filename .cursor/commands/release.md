---
description: >-
  Run Blind Canvas release checks (frontend typecheck/test/build, backend
  pytest, validate_specs, secret scan), optional git commit (manual or auto),
  and push to origin main. Deploy is not wired yet (TASK-012).
  Use when shipping, before push, or when the user says リリース / release /
  preflight / ship / 公開前チェック.
---

# Release pipeline

プロジェクトルートでシェルを実行する。**push は常に `origin main`（ローカルも `main` 必須）。**

詳細な公開ゲート（実機・実API・第三者テスト・記事・応募）は `.claude/skills/release-check` も参照する。技術チェック通過と公開可否は別。

## チェックのみ（コミット・プッシュしない）

```bash
./scripts/release.sh
```

1. `frontend`: `npm run typecheck` / `npm test` / `npm run build`
2. `backend`: pytest（`.venv` があればそれを使う）
3. `python3 scripts/validate_specs.py`
4. 追跡ファイルの簡易シークレット検出（GitHub PAT、秘密鍵、長い AmiVoice キー実値など）

E2E も回す場合:

```bash
./scripts/release.sh --e2e
```

## 一発：自動コミット + push main（デプロイなし）

```bash
./scripts/release.sh --ship
```

- チェック後 `git add -A` → 自動コミット（件名は変更ファイルベース、本文にパス一覧）→ `git push origin main`
- **デプロイはしない**（Docker / Fly.io は TASK-012）
- 意図を履歴に残したいときは `--ship` ではなく `--commit` を使う

## 意図・背景を明確にしたいとき（推奨）

```bash
./scripts/release.sh --commit "feat: accept descriptive AmiVoice utterances" --push
```

`--ship` と `--commit` は同時に使えない。

## デプロイ

```bash
./scripts/release.sh --deploy
```

現状は **BLOCKED**（未整備）。チェックと push までは `--ship` / `--commit … --push` を使う。

## 前提

- Node.js / ローカル Google Chrome（`--e2e` 時）/ Python 3.11+ と `backend/.venv`
- **push**: `origin` の **main**。別ブランチなら `main` にマージしてから
- **禁止（AGENTS）**: 秘密情報のコミット、未許可の実API呼び出し・課金・公開応募。スクリプトは実APIを呼ばない

## エージェント向けメモ

- 「リリースして」「チェックして」→ まず `./scripts/release.sh`（必要なら `--e2e`）
- 「コミットしてプッシュ」→ ユーザー明示があるときだけ `./scripts/release.sh --commit "…" --push` または `--ship`
- 公開・応募・デプロイの可否は `release-check` Skill の報告と所有者承認が別途必要
- `.env` は gitignore。追跡ファイルに API キー実値があればシークレットチェックで失敗する
