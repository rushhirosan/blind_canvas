#!/usr/bin/env bash
# リリース前チェック → 任意でコミット → 任意で push（origin main）→ 任意で Fly デプロイ
#
# 使い方:
#   ./scripts/release.sh
#   ./scripts/release.sh --e2e
#   ./scripts/release.sh --commit "feat: something" --push
#   ./scripts/release.sh --ship
#     → チェック後、自動コミット → origin main へ push → fly deploy
#   ./scripts/release.sh --deploy
#     → チェック後、fly deploy のみ（commit/push なし）

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

COMMIT_MSG=""
DO_DEPLOY=false
DO_PUSH=false
DO_SHIP=false
DO_E2E=false

while [[ $# -gt 0 ]]; do
  case "$1" in
    --commit)
      COMMIT_MSG="${2:-}"
      if [[ -z "$COMMIT_MSG" ]]; then echo "error: --commit needs a message"; exit 1; fi
      shift 2
      ;;
    --deploy)
      DO_DEPLOY=true
      shift
      ;;
    --push)
      DO_PUSH=true
      shift
      ;;
    --ship)
      DO_SHIP=true
      DO_PUSH=true
      DO_DEPLOY=true
      shift
      ;;
    --e2e)
      DO_E2E=true
      shift
      ;;
    -h|--help)
      cat <<EOF
Usage: $0 [options]

  (no args)     frontend typecheck/test/build、backend pytest、validate_specs、secret scan
  --e2e         上記に加えて Playwright E2E（要 Chrome）
  --ship        上記のあと、自動コミット → origin main へ push → Fly デプロイ
  --commit MSG  手動メッセージでコミット（チェック通過後）
  --push        --commit または --ship と併用。origin main へ push（ローカルは main 必須）
  --deploy      チェック後に Fly デプロイ（fly.toml の app。マシンは 1 台）

例:
  $0
  $0 --e2e
  $0 --commit "fix: tip copy" --push --deploy
  $0 --ship
  $0 --deploy
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: $1 (use --help)"
      exit 1
      ;;
  esac
done

if [[ "$DO_SHIP" == true && -n "$COMMIT_MSG" ]]; then
  echo "error: --ship と --commit は同時に使えません"
  exit 1
fi

if [[ "$DO_PUSH" == true && "$DO_SHIP" == false && -z "$COMMIT_MSG" ]]; then
  echo "error: --push は --commit または --ship と併用してください"
  exit 1
fi

generate_auto_commit_subject() {
  local files=() line n prefix
  while IFS= read -r line; do
    [[ -n "$line" ]] && files+=("$line")
  done < <(git diff --cached --name-only)
  n=${#files[@]}
  if [[ "$n" -eq 0 ]]; then
    echo ""
    return 1
  fi

  local all_test=true all_md=true
  local has_frontend=false has_backend=false has_docs=false has_scripts=false
  for line in "${files[@]}"; do
    [[ "$line" == *test* || "$line" == e2e/* ]] || all_test=false
    [[ "$line" == *.md ]] || all_md=false
    case "$line" in
      frontend/*) has_frontend=true ;;
      backend/*) has_backend=true ;;
      docs/*|*.md) has_docs=true ;;
      scripts/*|.cursor/*|.github/*|Dockerfile*|fly.toml|e2e/*) has_scripts=true ;;
    esac
  done

  if [[ "$all_test" == true ]]; then
    prefix="test"
  elif [[ "$all_md" == true ]]; then
    prefix="docs"
  elif [[ "$has_frontend" == true && "$has_backend" == false ]]; then
    prefix="feat"
  elif [[ "$has_backend" == true && "$has_frontend" == false ]]; then
    prefix="feat"
  elif [[ "$has_scripts" == true && "$has_frontend" == false && "$has_backend" == false ]]; then
    prefix="chore"
  else
    prefix="chore"
  fi

  local names=() seen="|"
  for line in "${files[@]}"; do
    local base
    base="$(basename "$line")"
    case "$seen" in
      *"|${base}|"*) continue ;;
    esac
    seen="${seen}${base}|"
    names+=("$base")
  done
  local namepart="" extra="" maxnames=3 i=0 parts=()
  for name in "${names[@]}"; do
    [[ "$i" -ge "$maxnames" ]] && break
    parts+=("$name")
    i=$((i + 1))
  done
  if [[ ${#parts[@]} -gt 0 ]]; then
    namepart=$(printf '%s, ' "${parts[@]}" | sed 's/, $//')
  else
    namepart="(no basename)"
  fi
  if [[ ${#names[@]} -gt "$maxnames" ]]; then
    extra=" (+$(( ${#names[@]} - maxnames )) more)"
  fi

  local subject="${prefix}: ${namepart}${extra}"
  if [[ ${#subject} -gt 72 ]]; then
    subject="${subject:0:69}..."
  fi
  echo "$subject"
}

generate_auto_commit_body() {
  local n
  n=$(git diff --cached --name-only | wc -l | tr -d ' ')
  if [[ "$n" -eq 0 ]]; then
    return 1
  fi
  echo "Changed paths (${n}):"
  git diff --cached --name-only | sed 's/^/- /'
  echo ""
  echo "For intent in history, prefer: ./scripts/release.sh --commit \"feat: …\" --push"
}

assert_on_main_branch() {
  local cur
  cur="$(git branch --show-current)"
  if [[ "$cur" != "main" ]]; then
    echo "ERROR: push / 本番デプロイは main ブランチでのみ実行してください（現在: ${cur}）。git switch main してから再実行してください。"
    exit 1
  fi
}

fly_app_name() {
  local name
  name="$(awk -F'"' '/^app[[:space:]]*=/ {print $2; exit}' "$ROOT/fly.toml")"
  if [[ -z "$name" ]]; then
    echo "ERROR: fly.toml から app 名を読めません" >&2
    exit 1
  fi
  echo "$name"
}

deploy_fly() {
  local app url health
  if ! command -v fly >/dev/null 2>&1; then
    echo "ERROR: fly CLI がありません。https://fly.io/docs/hands-on/install-flyctl/ を参照してください。"
    exit 1
  fi
  assert_on_main_branch
  app="$(fly_app_name)"
  url="https://${app}.fly.dev"
  echo "==> fly deploy -a ${app} --ha=false"
  fly deploy -a "$app" --ha=false
  # 既存デプロイで HA の 2 台が残っている場合に 1 台へ戻す
  fly scale count 1 --yes -a "$app" >/dev/null
  echo "==> health check ${url}/api/health"
  health="$(curl -fsS -m 60 "${url}/api/health")"
  echo "  ${health}"
  if [[ "$health" != *"\"status\":\"ok\""* ]]; then
    echo "ERROR: health が ok ではありません"
    exit 1
  fi
  curl -fsS -m 45 -o /dev/null "${url}/"
  echo "OK: デプロイ完了 → ${url}/"
}

backend_python() {
  if [[ -x "$ROOT/backend/.venv/bin/python" ]]; then
    echo "$ROOT/backend/.venv/bin/python"
  else
    echo "python3"
  fi
}

STEP=1
TOTAL=4
if [[ "$DO_E2E" == true ]]; then
  TOTAL=5
fi

echo "==> ${STEP}/${TOTAL} frontend typecheck + test + build"
STEP=$((STEP + 1))
(
  cd frontend
  npm run typecheck
  npm test
  npm run build
)

echo "==> ${STEP}/${TOTAL} backend pytest"
STEP=$((STEP + 1))
(
  cd backend
  "$(backend_python)" -m pytest -q
)

echo "==> ${STEP}/${TOTAL} validate_specs.py"
STEP=$((STEP + 1))
# jsonschema / PyYAML は backend の dev 依存。venv があればそれを使う。
"$(backend_python)" scripts/validate_specs.py

if [[ "$DO_E2E" == true ]]; then
  echo "==> ${STEP}/${TOTAL} Playwright E2E"
  STEP=$((STEP + 1))
  (
    cd e2e
    npx playwright test
  )
fi

echo "==> ${STEP}/${TOTAL} 秘密情報チェック（ヒューリスティック）"
FOUND=0
# 実キー風のみ（ドキュメントの AMIVOICE_API_KEY=<…> や空は対象外）
SECRET_RE='(ghp_[a-zA-Z0-9]{20,}|github_pat_[a-zA-Z0-9_]+|glpat-[a-zA-Z0-9_-]{20,}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|AIza[0-9A-Za-z_-]{35}|AMIVOICE_API_KEY=[A-Fa-f0-9]{40,})'
while IFS= read -r -d '' f; do
  case "$f" in
    *.png|*.jpg|*.jpeg|*.gif|*.webp|*.ico|*.pdf|*.svg|package-lock.json) continue ;;
  esac
  if grep -nE "$SECRET_RE" "$f" 2>/dev/null | grep -vE 'dummy-key|e2e-dummy|SECRET\b|amivoice_api_key=""'; then
    echo "  疑わしいパターン: $f"
    FOUND=1
  fi
done < <(git ls-files -z)

if [[ "$FOUND" -ne 0 ]]; then
  echo "ERROR: 上記を修正するか、追跡ファイルから秘密情報を削除してから再実行してください。.env は gitignore のままにしてください。"
  exit 1
fi

echo "OK: チェック完了（release-check: 実機・実API・第三者テスト・公開ゲートは別途。未確認は NOT_RUN）"

# --- git / push / deploy（チェック完了後のみ）---

if [[ -n "$COMMIT_MSG" ]] || [[ "$DO_SHIP" == true ]]; then
  git add -A
fi

if [[ -n "$COMMIT_MSG" ]]; then
  echo "==> git commit（手動メッセージ）"
  if git diff --cached --quiet; then
    echo "コミットする変更がありません（作業ツリーは空）"
  else
    git commit -m "$COMMIT_MSG"
  fi
elif [[ "$DO_SHIP" == true ]]; then
  echo "==> git commit（変更内容から自動生成。意図は --commit で）"
  if git diff --cached --quiet; then
    echo "変更なしのためコミットをスキップ"
  else
    AUTO_SUBJECT="$(generate_auto_commit_subject)"
    AUTO_BODY="$(generate_auto_commit_body)"
    echo "  件名: $AUTO_SUBJECT"
    git commit -m "$AUTO_SUBJECT" -m "$AUTO_BODY"
  fi
fi

if [[ "$DO_PUSH" == true ]]; then
  assert_on_main_branch
  echo "==> git push origin main"
  git push origin main
fi

if [[ "$DO_DEPLOY" == true ]]; then
  deploy_fly
fi

echo "OK: 完了"
