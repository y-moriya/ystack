#!/usr/bin/env bash
# ystack (pstack 日本語・Antigravity 最適化版) ワンコマンドインストーラー (macOS / Linux / WSL)
#
# 使い方:
#   curl -fsSL https://raw.githubusercontent.com/y-moriya/ystack/antigravity/antigravity/install.sh | bash
#   ./antigravity/install.sh
#   ./antigravity/install.sh --workspace /path/to/repo
#   ./antigravity/install.sh --disable-pstack

set -euo pipefail

WORKSPACE=""
BRANCH="antigravity"
REPO_URL="https://github.com/y-moriya/ystack.git"
DISABLE_PSTACK="false"
AUTO_UPDATE="false"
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
    --disable-pstack)
      DISABLE_PSTACK="true"
      shift
      ;;
    --auto-update)
      AUTO_UPDATE="true"
      shift
      ;;
    --skip-validate)
      SKIP_VALIDATE="true"
      shift
      ;;
    -h|--help)
      echo "Usage: $0 [--workspace <path>] [--branch <branch>] [--disable-pstack] [--auto-update] [--skip-validate]"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PARENT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

if [[ -f "$PARENT_DIR/plugin.json" && -f "$PARENT_DIR/skills/yu-mode/SKILL.md" ]]; then
  SOURCE_DIR="$PARENT_DIR"
else
  CACHE_DIR="$HOME/.gemini/cache/ystack-src"
  mkdir -p "$HOME/.gemini/cache"
  if [[ -d "$CACHE_DIR/.git" ]]; then
    echo "[ystack] 既存キャッシュを更新しています ($CACHE_DIR)..."
    git -C "$CACHE_DIR" fetch origin "$BRANCH"
    git -C "$CACHE_DIR" checkout "$BRANCH"
    git -C "$CACHE_DIR" pull --ff-only origin "$BRANCH"
  else
    echo "[ystack] $REPO_URL ($BRANCH ブランチ) をクローンしています..."
    git clone --branch "$BRANCH" --single-branch "$REPO_URL" "$CACHE_DIR"
  fi
  SOURCE_DIR="$CACHE_DIR"
fi

copy_plugin_clean() {
  local src="$1"
  local dest="$2"
  rm -rf "$dest"
  mkdir -p "$dest"
  for item in plugin.json hooks.json LICENSE README.md skills agents rules assets antigravity docs automations; do
    if [[ -e "$src/$item" ]]; then
      cp -R "$src/$item" "$dest/$item"
    fi
  done
  if [[ -e "$src/.git" ]]; then
    local sha
    sha="$(git -C "$src" rev-parse HEAD 2>/dev/null || true)"
    if [[ -n "$sha" ]]; then
      printf "%s\n" "$sha" > "$dest/.ystack-commit"
    fi
  fi
}

AGY_BIN="$(command -v agy || true)"
echo "[ystack] ソースディレクトリ: $SOURCE_DIR"

if [[ "$SKIP_VALIDATE" != "true" && -n "$AGY_BIN" ]]; then
  echo "[ystack] agy plugin validate --strict を実行しています..."
  "$AGY_BIN" plugin validate "$SOURCE_DIR" --strict
fi

if [[ -n "$WORKSPACE" ]]; then
  DEST_DIR="$WORKSPACE/.agents/plugins/ystack"
  echo "[ystack] ワークスペースローカルへ配置しています: $DEST_DIR"
  copy_plugin_clean "$SOURCE_DIR" "$DEST_DIR"
  if [[ "$SKIP_VALIDATE" != "true" && -n "$AGY_BIN" ]]; then
    "$AGY_BIN" plugin validate "$DEST_DIR" --strict
  fi
elif [[ -n "$AGY_BIN" ]]; then
  echo "[ystack] Antigravity へグローバルインストールしています..."
  if "$AGY_BIN" plugin list 2>/dev/null | grep -Eq '^- ystack\b'; then
    "$AGY_BIN" plugin uninstall ystack >/dev/null || true
  fi
  STAGE_DIR="$(mktemp -d)"
  trap 'rm -rf "$STAGE_DIR"' EXIT
  copy_plugin_clean "$SOURCE_DIR" "$STAGE_DIR"
  "$AGY_BIN" plugin install "$STAGE_DIR"
  if [[ "$DISABLE_PSTACK" == "true" ]]; then
    "$AGY_BIN" plugin disable pstack || true
  fi
  echo ""
  echo "=== インストール済みプラグイン一覧 ==="
  "$AGY_BIN" plugin list
else
  GLOBAL_DEST="$HOME/.gemini/config/plugins/ystack"
  echo "[ystack] agy CLI が見つからないため、直接 $GLOBAL_DEST へ配置します。"
  copy_plugin_clean "$SOURCE_DIR" "$GLOBAL_DEST"
fi

if [[ "$AUTO_UPDATE" == "true" ]] && command -v node >/dev/null 2>&1; then
  if [[ -n "$WORKSPACE" ]]; then
    INSTALLED_ROOT="$(cd "$WORKSPACE" && pwd)/.agents/plugins/ystack"
  else
    INSTALLED_ROOT="$HOME/.gemini/config/plugins/ystack"
  fi
  if [[ -f "$INSTALLED_ROOT/antigravity/scripts/update.mjs" ]]; then
    CFG_ARGS=("$INSTALLED_ROOT/antigravity/scripts/update.mjs" "config" "--auto-update" "on" "--target" "$INSTALLED_ROOT")
    [[ -n "$WORKSPACE" ]] && CFG_ARGS+=("--workspace" "$(cd "$WORKSPACE" && pwd)")
    node "${CFG_ARGS[@]}"
  fi
fi

echo ""
echo "[ystack] 導入が完了しました。既存の pstack プラグインとも並存できます。Antigravity のチャットで /yu-mode を入力して開始してください。"
