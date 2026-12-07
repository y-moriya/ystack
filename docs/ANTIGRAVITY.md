# Antigravity 最適化と Cursor 要素の対応表（`docs/ANTIGRAVITY.md`）

本ドキュメントは、`antigravity` ブランチで実施した Antigravity 向け最適化の設計方針、既存の `pstack` プラグインとの並存設計、および元の Cursor 固有要素との対応表を記録したものです。

---

## 1. 最適化の基本方針

1. **Planner × Executor 二段階オーケストレーターの徹底活用**:
   - Antigravity の会話ループでは、**Plan Mode（高推論 Planner モデル）** と **Execution Mode（高速 Executor モデル）** が `exit_plan_mode` / `enter_plan_mode` を介して責務を分担します。
   - 単一モデル前提の `/poteto-mode` に加え、この二段階オーケストレーション専用エントリーポイント **`/yu-mode`**（[skills/yu-mode/SKILL.md](../skills/yu-mode/SKILL.md)）を新設しました。
2. **既存 `pstack` プラグインとの完全並存**:
   - **スキルの可視化と識別**: 本家 Cursor 版で59スキルに付いていた `disable-model-invocation: true`（Antigravity では `<skills>` カタログから非表示になってしまう）を除去し、全63スキルの `description` 先頭に `[ystack] ` を付与して `pstack` の英語スキルと明確に区別できるようにしています。
   - **サブエージェント名の衝突回避**: Antigravity の `<subagents>` は `name` 単位のフラットな名前空間のため、`pstack` の `poteto-agent` / `comment-sicko` と衝突しない専用名 **`yu-agent`**・**`yu-comment-sicko`** を採用しています。
   - **設定スキルの分離**: `/setup-pstack` と競合しない専用設定スキル **`/setup-ystack`**（[skills/setup-ystack/SKILL.md](../skills/setup-ystack/SKILL.md)）を追加し、設定ファイルを `.agents/rules/ystack-models.md` / `~/.gemini/config/ystack-models.md` へ分離しています。
3. **翻訳済みファイル本文への変更を最小化**:
   - 60 スキルおよび 22 プレイブックの本文は原則そのまま保持し、常時有効ルール（[rules/AGENTS.md](../rules/AGENTS.md)）とランタイム対応表（[antigravity/harness.md](../antigravity/harness.md)）によって Antigravity ツールへ動的マッピングします。
4. **公式バリデータ（`agy plugin validate --strict`）完全合格**:
   - Antigravity のネイティブプラグインローダーがエラー 0・警告 0 で全スキル・全サブエージェント・ルールを読み込める構造に整備しています。

---

## 2. Cursor 固有要素 → Antigravity 置換・対応表

### 2.1 ファイル・構造レベルの対応

| Cursor 固有の元要素（`upstream` / `ja`） | Antigravity 最適化後（`antigravity`） | 変更内容・理由 |
|---|---|---|
| `.cursor-plugin/plugin.json` | **削除** → ルート [plugin.json](../plugin.json) へ統合 | Antigravity ネイティブプラグインはルート `plugin.json` を読む。`name` を `ystack`、`version` を `0.15.51-ag.1` に更新し、`logo: "assets/logo.png"` をルートへ移行 |
| `skills/*/SKILL.md` の `disable-model-invocation: true`、`icon:`、`color:` | `antigravity` ブランチで除去 ＋ `description` に `[ystack] ` 付与 | Antigravity の `<skills>` カタログで全スキルを有効化し、`pstack` 並存環境でも一目で識別可能にする |
| `agents/poteto-agent.md`（Cursor 専用 `is_background`・`model: claude-opus-5-5-xhigh-fast`） | [agents/yu-agent.md](../agents/yu-agent.md) へ置換 | Antigravity ローダーが拒否する Cursor モデルスラッグを排除し、`pstack` の `poteto-agent` と衝突しない専用名 `yu-agent` とする |
| `agents/comment-sicko.md`（`name: comment-sicko`） | [agents/yu-comment-sicko.md](../agents/yu-comment-sicko.md)（`name: yu-comment-sicko`）へ改名 | `pstack` の `comment-sicko` との `<subagents>` 名前衝突を回避して完全並存させる |
| `.cursor/rules/*.mdc`、`.cursor/rules/**`、`CLAUDE.md`、`~/.cursor/rules/pstack-models.mdc` | [rules/AGENTS.md](../rules/AGENTS.md) ＋ [skills/setup-ystack/SKILL.md](../skills/setup-ystack/SKILL.md)（`ystack-models.md`） ＋ [antigravity/harness.md](../antigravity/harness.md) | プラグイン有効時に自動ロードされる `rules/AGENTS.md` で `/yu-mode` ルーティング・`pstack` 並存ルール・ハーネス読み替えを常時適用。`/no-prose` 等の `CLAUDE.md`/`.cursor/rules/**` 参照も `GEMINI.md`/`AGENTS.md`/`.agents/rules/*.md` へ読み替え |
| `/poteto-mode`（単一モデル前提） | [skills/yu-mode/SKILL.md](../skills/yu-mode/SKILL.md) + [skills/yu-mode/worker.md](../skills/yu-mode/worker.md) | Planner × Executor 分担専用の `/yu-mode` エントリーポイントを追加。22 プレイブックと 24 原則は既存翻訳ファイルをそのまま再利用 |
| `docs/harness/claude-code.md` | [antigravity/harness.md](../antigravity/harness.md) | Cursor ツール・サブエージェント引数・モデル・パス・トランスクリプトを Antigravity へ 1:1 マッピング |
| `automations/benny/`（Cursor Automations クラウド専用） | [antigravity/automations/benny_workflow.py](../antigravity/automations/benny_workflow.py) + [README.md](../antigravity/automations/README.md) | 翻訳済み `automations/benny/` 本体を壊さず、`run_workflow`（`agent` / `parallel` / `phase`）＋ `schedule` cron 実行へ適応 |
| `/add-plugin pstack` | `agy plugin install https://github.com/y-moriya/ystack` / [install.ps1](../antigravity/install.ps1) / [install.sh](../antigravity/install.sh) | 公開リポジトリからどの環境でも 1 コマンドで導入可能 |
| （なし・`ystack` 拡張） | [hooks.json](../hooks.json) + [update.mjs](../antigravity/scripts/update.mjs) + [update.ps1](../antigravity/update.ps1) / [update.sh](../antigravity/update.sh) + [skills/update-ystack/SKILL.md](../skills/update-ystack/SKILL.md) | コマンド一発での更新と、`auto_update: true` 設定時の `/yu-mode` 起動時自動最新化（`PreInvocation` フック）に対応 |
| `README.md`（本家 `pstack` README の日本語訳） | [README.md](../README.md)（`ystack` ネイティブ版）＋ [docs/UPSTREAM_README.ja.md](./UPSTREAM_README.ja.md)（翻訳版アーカイブ） | `antigravity` ブランチの顔として `ystack` 自身のアーキテクチャ・導入手順を前面に構築 |

### 2.2 ツール・ランタイム機能の対応（要約）

詳細は [antigravity/harness.md](../antigravity/harness.md) を参照してください。

| Cursor | Antigravity |
|---|---|
| `Task`（単独委譲） | `invoke_subagent`（`TypeName: "yu-agent" / "yu-comment-sicko" / "research" / "self"`） |
| `Task`（多並列ファンアウト・多段パイプライン） | `run_workflow`（Python スクリプト：`agent`, `parallel`, `pipeline`, `phase`） |
| `AskQuestion` | `ask_question` |
| `todolist` | `update_steps` |
| `environment: "cloud"` / `"local"` | `Workspace: "share"`（worktree 相当）または `"branch"`（独立クローン） / `"inherit"` |
| `readonly: true` | `TypeName: "research"`（読み取り専用サンドボックス） |
| `resume` | `send_message`（`Recipient: "<conversationId>"`） |
| `/loop` | `schedule` ツール（タイマー／cron）または `/goal`・`/schedule` |
| `~/.cursor/projects/<slug>/agent-transcripts/` | `<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` |

---

## 3. Planner × Executor アーキテクチャ（`/yu-mode`）

```mermaid
flowchart LR
  User["ユーザー依頼 (/yu-mode)"] --> Planner["Planning Turn (Planner モデル)"]
  Planner -->|"read_file / research / 設計・型確定 / Re-plan条件策定"| ExitPlan["exit_plan_mode"]
  ExitPlan --> Executor["Execution Turn (Executor モデル)"]
  Executor -->|"update_steps + 並列バッチ編集 + yu-agent / run_workflow"| Verify["実物検証 (Prove It Works)"]
  Executor -->|"Re-plan if 該当 / 2回連続失敗 / [plan review due]"| EnterPlan["enter_plan_mode"]
  EnterPlan --> Planner
  Verify -->|"検証合格"| Done["根拠付き完了報告"]
```

---

## 4. 検証と配布

- **プラグイン検証コマンド**:
  ```bash
  agy plugin validate https://github.com/y-moriya/ystack --strict --json
  ```
- **ワンコマンド導入（どの環境からでも実行可能）**:
  ```bash
  agy plugin install https://github.com/y-moriya/ystack
  ```
- **外部ホスティング選択肢**: [antigravity/hosting/README.md](../antigravity/hosting/README.md) を参照してください。
