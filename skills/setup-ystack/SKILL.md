---
name: setup-ystack
description: "[ystack] Antigravity 上で ystack が使用する役割別モデルティア（Planner / Executor / subagent Model）を設定し、.agents/rules/ystack-models.md または ~/.gemini/config/ystack-models.md へ書き出す。pstack の設定ファイルと競合しない。/setup-ystack、setup-ystack、または ystack のモデル設定変更時に使用。"
---

# Setup ystack

`ystack` 専用のモデル・推論レベル設定ファイル、および `auto_update` 設定を管理するスキルである。既存の `pstack`（`~/.cursor/rules/pstack-models.mdc` や `~/.claude/rules/pstack-models.md`）には一切触れず、安全に並存できる。

## 手順

1. ユーザーに設定スコープを確認する（指定がなければワークスペース単位の `.agents/rules/ystack-models.md` を推奨。グローバル適用を希望する場合は `~/.gemini/config/ystack-models.md`）。
2. Antigravity の `invoke_subagent` で利用可能なモデルティア（`inherit` / `pro` / `flash` / `flash_lite`）と、Orchestrator の Planner / Executor 運用方針を提示する。
3. 選択結果に基づき、以下の形式でモデル設定ファイルを書き出す。

```markdown
# ystack モデル設定（Antigravity 用）

- planning-turn: Planner モデル（Antigravity の Plan Mode 設定に従う）
- execution-turn: Executor モデル（Antigravity の Execution Mode 設定に従う）
- yu-agent (code / feature / bug-fix / refactoring): inherit
- research (read-only codebase survey): flash
- mechanical-batch / verification: flash
- yu-comment-sicko (no-comments): inherit
```

4. あわせて `/yu-mode` 起動時の自動アップデート（`auto_update`）を有効にするか確認する。ユーザーが有効化を希望した場合は、`../../antigravity/scripts/update.mjs` を実行して `~/.gemini/config/ystack-config.json` に `auto_update: true` を保存する（ワークスペース単位で上書きする場合は `--workspace <repo>` を付与する）。

```bash
node <plugin_root>/antigravity/scripts/update.mjs config --auto-update on
```

5. 書き出したファイルのパスと各役割の設定値（および `auto_update` 設定）を簡潔に報告し、`/yu-mode` から即座に反映されることを案内する。
