#!/usr/bin/env bash
# ystack (pstack 日本語・Antigravity 最適化版) ワンコマンドアップデーター (macOS / Linux / WSL)
#
# 使い方:
#   curl -fsSL https://raw.githubusercontent.com/y-moriya/ystack/antigravity/antigravity/update.sh | bash
#   ./antigravity/update.sh --auto-update on
#   ./antigravity/update.sh --workspace /path/to/repo --check

set -euo pipefail

WORKSPACE=""
BRANCH="antigravity"
REPO_URL="https://github.com/y-moriya/ystack.git"
AUTO_UPDATE=""
INTERVAL_MINUTES="-1"
CHECK_ONLY="false"
SKIP_VALIDATE="false"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --workspace)
      WORKSPACE="$2"
      shift 2
      ;;
    --branch)
      BRANCH="$2"
      shift 2
      ;;
    --repo-url)
      REPO_URL="$2"
      shift 2
      ;;
    --auto-update)
      AUTO_UPDATE="$2"
      shift 2
      ;;
    --interval)
      INTERVAL_MINUTES="$2"
      shift 2
      ;;
    --check)
      CHECK_ONLY="true"
      shift
      ;;
    --skip-validate)
      SKIP_VALIDATE="true"
      shift
      ;;
    -h|--help)
      echo "Usage: $0 [--workspace <path>] [--branch <branch>] [--repo-url <url>] [--auto-update on|off] [--interval <minutes>] [--check] [--skip-validate]"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

PLUGIN_ITEMS=(plugin.json hooks.json LICENSE README.md skills agents rules assets antigravity docs automations)

read_manifest_version() {
  local dir="$1"
  local file="$dir/plugin.json"
  if [[ ! -f "$file" ]]; then
    echo "unknown"
    return
  fi
  if command -v node >/dev/null 2>&1; then
    node -e "const fs=require('fs');try{console.log(JSON.parse(fs.readFileSync(process.argv[1],'utf8')).version||'unknown')}catch{console.log('unknown')}" "$file"
  else
    sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$file" | head -n 1
  fi
}

sync_cache_repo() {
  local cache_repo="$1"
  mkdir -p "$(dirname "$cache_repo")"
  if [[ -d "$cache_repo/.git" ]]; then
    echo "[ystack] ソースキャッシュを更新しています ($cache_repo)..." >&2
    git -C "$cache_repo" fetch --quiet origin "$BRANCH"
    git -C "$cache_repo" checkout --quiet "$BRANCH"
    git -C "$cache_repo" pull --ff-only --quiet origin "$BRANCH"
  else
    echo "[ystack] $REPO_URL ($BRANCH ブランチ) をクローンしています..." >&2
    git clone --quiet --branch "$BRANCH" --single-branch "$REPO_URL" "$cache_repo"
  fi
  git -C "$cache_repo" rev-parse HEAD
}

sync_plugin_tree() {
  local src="$1"
  local dest="$2"
  mkdir -p "$dest"
  for item in "${PLUGIN_ITEMS[@]}"; do
    rm -rf "$dest/$item"
    if [[ -e "$src/$item" ]]; then
      cp -R "$src/$item" "$dest/$item"
    fi
  done
}

if [[ -n "$WORKSPACE" ]]; then
  WS_ROOT="$(cd "$WORKSPACE" && pwd)"
  DEST_DIR="$WS_ROOT/.agents/plugins/ystack"
else
  WS_ROOT=""
  DEST_DIR="$HOME/.gemini/config/plugins/ystack"
fi

AGY_BIN="$(command -v agy || true)"
CACHE_REPO="$HOME/.gemini/cache/ystack-src"

if [[ ! -d "$DEST_DIR" ]]; then
  if [[ "$CHECK_ONLY" == "true" ]]; then
    echo "[ystack] インストール先が見つかりません: $DEST_DIR"
    exit 1
  fi
  echo "[ystack] 未導入のため新規インストールを実行します: $DEST_DIR"
  if [[ -z "$WORKSPACE" && -n "$AGY_BIN" && "$REPO_URL" == "https://github.com/y-moriya/ystack.git" && "$BRANCH" == "antigravity" ]]; then
    "$AGY_BIN" plugin install https://github.com/y-moriya/ystack
  else
    SHA="$(sync_cache_repo "$CACHE_REPO")"
    sync_plugin_tree "$CACHE_REPO" "$DEST_DIR"
    printf "%s\n" "$SHA" > "$DEST_DIR/.ystack-commit"
  fi
else
  FROM_VER="$(read_manifest_version "$DEST_DIR")"
  if [[ -e "$DEST_DIR/.git" ]]; then
    if [[ -n "$(git -C "$DEST_DIR" status --porcelain)" ]]; then
      echo "[ystack] インストール先に未コミットの変更があるため更新を中断しました: $DEST_DIR" >&2
      exit 1
    fi
    FROM_SHA="$(git -C "$DEST_DIR" rev-parse HEAD)"
    git -C "$DEST_DIR" fetch --quiet origin "$BRANCH"
    REMOTE_SHA="$(git -C "$DEST_DIR" rev-parse "origin/$BRANCH")"
    if [[ "$FROM_SHA" == "$REMOTE_SHA" ]]; then
      echo "[ystack] すでに最新です (git): $FROM_VER (${FROM_SHA:0:7})"
    elif [[ "$CHECK_ONLY" == "true" ]]; then
      echo "[ystack] 更新が利用可能です (git): ${FROM_SHA:0:7} -> ${REMOTE_SHA:0:7}"
    else
      git -C "$DEST_DIR" pull --ff-only --quiet origin "$BRANCH"
      TO_VER="$(read_manifest_version "$DEST_DIR")"
      TO_SHA="$(git -C "$DEST_DIR" rev-parse HEAD)"
      echo "[ystack] 更新しました (git): $FROM_VER (${FROM_SHA:0:7}) -> $TO_VER (${TO_SHA:0:7})"
    fi
  else
    REMOTE_SHA="$(sync_cache_repo "$CACHE_REPO")"
    MARKER_FILE="$DEST_DIR/.ystack-commit"
    FROM_SHA=""
    if [[ -f "$MARKER_FILE" ]]; then
      FROM_SHA="$(tr -d '[:space:]' < "$MARKER_FILE")"
    fi
    if [[ -n "$FROM_SHA" && "$FROM_SHA" == "$REMOTE_SHA" ]]; then
      echo "[ystack] すでに最新です (copy): $FROM_VER (${REMOTE_SHA:0:7})"
    elif [[ "$CHECK_ONLY" == "true" ]]; then
      TO_VER="$(read_manifest_version "$CACHE_REPO")"
      FROM_SHORT="${FROM_SHA:0:7}"
      echo "[ystack] 更新が利用可能です (copy): $FROM_VER (${FROM_SHORT:-legacy}) -> $TO_VER (${REMOTE_SHA:0:7})"
    else
      sync_plugin_tree "$CACHE_REPO" "$DEST_DIR"
      printf "%s\n" "$REMOTE_SHA" > "$MARKER_FILE"
      TO_VER="$(read_manifest_version "$DEST_DIR")"
      FROM_SHORT="${FROM_SHA:0:7}"
      echo "[ystack] 更新しました (copy): $FROM_VER (${FROM_SHORT:-legacy}) -> $TO_VER (${REMOTE_SHA:0:7})"
    fi
  fi
fi

if [[ "$SKIP_VALIDATE" != "true" && "$CHECK_ONLY" != "true" && -n "$AGY_BIN" && -d "$DEST_DIR" ]]; then
  echo "[ystack] agy plugin validate --strict を実行しています..."
  "$AGY_BIN" plugin validate "$DEST_DIR" --strict
fi

UPDATE_SCRIPT="$DEST_DIR/antigravity/scripts/update.mjs"
if [[ -n "$AUTO_UPDATE" || "$INTERVAL_MINUTES" -ge 0 ]]; then
  if command -v node >/dev/null 2>&1 && [[ -f "$UPDATE_SCRIPT" ]]; then
    CFG_ARGS=("$UPDATE_SCRIPT" "config" "--target" "$DEST_DIR")
    [[ -n "$AUTO_UPDATE" ]] && CFG_ARGS+=("--auto-update" "$AUTO_UPDATE")
    [[ "$INTERVAL_MINUTES" -ge 0 ]] && CFG_ARGS+=("--interval" "$INTERVAL_MINUTES")
    [[ -n "$WS_ROOT" ]] && CFG_ARGS+=("--workspace" "$WS_ROOT")
    node "${CFG_ARGS[@]}"
  else
    echo "[ystack] node が見つからないため config の書き込みをスキップしました。" >&2
  fi
elif [[ "$CHECK_ONLY" != "true" ]] && command -v node >/dev/null 2>&1 && [[ -f "$UPDATE_SCRIPT" ]]; then
  SHOW_ARGS=("$UPDATE_SCRIPT" "config" "--show" "--target" "$DEST_DIR")
  [[ -n "$WS_ROOT" ]] && SHOW_ARGS+=("--workspace" "$WS_ROOT")
  node "${SHOW_ARGS[@]}"
fi
