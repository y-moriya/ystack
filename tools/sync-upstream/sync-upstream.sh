#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
if [[ -z "$REPO_ROOT" ]]; then
  echo "Error: Run this script inside the ystack Git repository." >&2
  exit 1
fi
cd "$REPO_ROOT"

if [[ -n "$(git status --porcelain)" ]]; then
  echo "Error: Working tree is not clean. Commit or stash changes before syncing." >&2
  git status --short >&2
  exit 1
fi

if [[ "$(git rev-parse --is-shallow-repository)" == "true" ]]; then
  echo "Error: Shallow repository detected. A full history clone is required so git subtree split preserves shared commits." >&2
  exit 1
fi

if ! git remote get-url upstream-src >/dev/null 2>&1; then
  echo "Error: Remote 'upstream-src' is not configured." >&2
  echo "Run: git remote add upstream-src https://github.com/cursor/plugins.git && git remote set-url --push upstream-src DISABLED" >&2
  exit 1
fi

if ! git show-ref --verify --quiet refs/heads/upstream; then
  echo "Error: Local 'upstream' branch not found. Run: git checkout -b upstream origin/upstream" >&2
  exit 1
fi

ORIGINAL_BRANCH=$(git symbolic-ref --short -q HEAD || true)
ORIGINAL_HEAD=$(git rev-parse HEAD)
restore_branch() {
  local current_branch
  current_branch=$(git symbolic-ref --short -q HEAD || true)
  if [[ -n "$ORIGINAL_BRANCH" && "$current_branch" != "$ORIGINAL_BRANCH" ]]; then
    git checkout -q "$ORIGINAL_BRANCH" || true
  elif [[ -z "$ORIGINAL_BRANCH" && "$(git rev-parse HEAD)" != "$ORIGINAL_HEAD" ]]; then
    git checkout -q "$ORIGINAL_HEAD" || true
  fi
}
trap restore_branch EXIT

OLD_UPSTREAM=$(git rev-parse upstream)
echo "OLD_UPSTREAM=$OLD_UPSTREAM"

echo "Fetching upstream-src main (full history; shallow fetch is never used)..."
git fetch upstream-src main

echo "Running git subtree split --prefix=pstack upstream-src/main..."
SPLIT_SHA=$(git subtree split --prefix=pstack upstream-src/main)
if [[ ! "$SPLIT_SHA" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Error: Unexpected subtree split SHA: '$SPLIT_SHA'" >&2
  exit 1
fi
echo "SPLIT_SHA=$SPLIT_SHA"

echo "Fast-forwarding local 'upstream' branch (--ff-only)..."
git checkout upstream
if ! git merge --ff-only "$SPLIT_SHA"; then
  echo "Error: Cannot fast-forward 'upstream' ($OLD_UPSTREAM) to $SPLIT_SHA." >&2
  echo "Do not merge or rebase 'upstream' automatically; inspect common history per docs/UPSTREAM_SYNC.md." >&2
  exit 1
fi

NEW_UPSTREAM=$(git rev-parse upstream)
echo "NEW_UPSTREAM=$NEW_UPSTREAM"

echo ""
echo "=== Upstream diff summary ($OLD_UPSTREAM..$NEW_UPSTREAM) ==="
if [[ "$OLD_UPSTREAM" == "$NEW_UPSTREAM" ]]; then
  echo "No upstream changes."
  echo "Added skills:   (none)"
  echo "Modified skills:(none)"
  echo "Deleted skills: (none)"
else
  ADDED_SKILLS=$(git diff --name-only --diff-filter=A "$OLD_UPSTREAM..upstream" -- 'skills/*/SKILL.md' || true)
  MODIFIED_SKILLS=$(git diff --name-only --diff-filter=M "$OLD_UPSTREAM..upstream" -- 'skills/*/SKILL.md' || true)
  DELETED_SKILLS=$(git diff --name-only --diff-filter=D "$OLD_UPSTREAM..upstream" -- 'skills/*/SKILL.md' || true)

  echo "Added skills:"
  if [[ -n "$ADDED_SKILLS" ]]; then echo "$ADDED_SKILLS" | sed 's/^/  - /'; else echo "  (none)"; fi
  echo "Modified skills:"
  if [[ -n "$MODIFIED_SKILLS" ]]; then echo "$MODIFIED_SKILLS" | sed 's/^/  - /'; else echo "  (none)"; fi
  echo "Deleted skills:"
  if [[ -n "$DELETED_SKILLS" ]]; then echo "$DELETED_SKILLS" | sed 's/^/  - /'; else echo "  (none)"; fi
  echo ""
  echo "git diff --stat:"
  git diff --stat "$OLD_UPSTREAM..upstream"
fi

echo ""
echo "=== Next steps (docs/UPSTREAM_SYNC.md Section 3) ==="
echo "1. Merge 'upstream' into 'ja' and resolve conflicts (plugin.json, .cursor-plugin/plugin.json, README.md, etc.)."
echo "2. Update ja version to <upstream-version>-ja.1 and translate added/changed skills per docs/GLOSSARY.md (preserve unchanged paragraphs)."
echo "3. Merge 'ja' into 'antigravity', apply Antigravity optimizations per docs/ANTIGRAVITY.md, and set version to <upstream-version>-ag.1."
echo "4. Push all 3 branches to origin: git push origin upstream ja antigravity (NEVER push to upstream-src)."
