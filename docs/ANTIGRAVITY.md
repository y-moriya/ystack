# Antigravity 最適化と Cursor 要素の対応表（`docs/ANTIGRAVITY.md`）

本ドキュメントは、`antigravity` ブランチで実施した Antigravity 向け最適化の設計方針と、元の Cursor 固有要素との対応表を記録したものです。

---

## 1. 最適化の基本方針

1. **Planner × Executor 二段階オーケストレーターの徹底活用**:
   - Antigravity の会話ループでは、**Plan Mode（高推論 Planner モデル）** と **Execution Mode（高速 Executor モデル）** が `exit_plan_mode` / `enter_plan_mode` を介して責務を分担します。
   - 単一モデル前提の `/poteto-mode` に加え、この二段階オーケストレーション専用エントリーポイント **`/yu-mode`（`/yu=mode`）**（[skills/yu-mode/SKILL.md](../skills/yu-mode/SKILL.md)）を新設しました。
2. **翻訳済みファイル本体への変更を最小化（非破壊レイヤリング）**:
   - 将来の `upstream → ja → antigravity` マージでコンフリクトを最小限にするため、追加ファイルで完結する最適化は `antigravity/`、`rules/`、`skills/yu-mode/`、`agents/yu-agent.md` へ分離しています。
   - 翻訳済み 59 スキルおよび 22 プレイブック本文は原則そのまま保持し、常時有効ルール（[rules/AGENTS.md](../rules/AGENTS.md)）とランタイム対応表（[antigravity/harness.md](../antigravity/harness.md)）によって Antigravity ツールへ動的マッピングします。
3. **公式バリデータ（`agy plugin validate --strict`）完全合格**:
   - Antigravity のネイティブプラグインローダーが警告・エラー 0 件で全スキル・全サブエージェント・ルールを読み込める構造に整備しています。

---

## 2. Cursor 固有要素 → Antigravity 置換・対応表

### 2.1 ファイル・構造レベルの対応

| Cursor 固有の元要素（`upstream` / `ja`） | Antigravity 最適化後（`antigravity`） | 変更内容・理由 |
|---|---|---|
| `.cursor-plugin/plugin.json` | **削除** → ルート [plugin.json](../plugin.json) へ統合 | Antigravity ネイティブプラグインはルート `plugin.json` を読む。`name` を `ystack`、`version` を `0.15.48-ag.1` に更新し、`logo: "assets/logo.png"` をルートへ移行 |
| `agents/poteto-agent.md`（`is_background: true`、`model: claude-opus-5-5-xhigh-fast`、`~/.cursor/plugins/` 探索） | [agents/poteto-agent.md](../agents/poteto-agent.md) を Antigravity 形式へ置換 | Cursor 専用モデルスラッグは Antigravity ローダーが `Invalid model tier` でスキップするため削除。探索パスを `~/.gemini/config/plugins/ystack/`・`.agents/plugins/ystack/`・`plugin.json` へ更新 |
| （新規） | [agents/yu-agent.md](../agents/yu-agent.md) | `/yu-mode` の Execution フェーズで Executor が起動する専用委譲サブエージェント |
| `.cursor/rules/*.mdc`、`~/.cursor/rules/pstack-models.mdc` | [rules/AGENTS.md](../rules/AGENTS.md)（および `.agents/rules/ystack-models.md` / `~/.gemini/config/GEMINI.md`） | Antigravity プラグインが自動マージする `rules/AGENTS.md` で `/yu-mode` ルーティングと `antigravity/harness.md` 読み替えを常時有効化 |
| `/poteto-mode`（単一モデル前提） | [skills/yu-mode/SKILL.md](../skills/yu-mode/SKILL.md) + [skills/yu-mode/worker.md](../skills/yu-mode/worker.md) | Planner × Executor 分担専用の `/yu-mode`（`/yu=mode`）エントリーポイントを追加。22 プレイブックと 24 原則は既存翻訳ファイルをそのまま再利用 |
| `docs/harness/claude-code.md` | [antigravity/harness.md](../antigravity/harness.md) | Cursor ツール・サブエージェント引数・モデル・パス・トランスクリプトを Antigravity へ 1:1 マッピング |
| `automations/benny/`（Cursor Automations クラウド専用） | [antigravity/automations/benny_workflow.py](../antigravity/automations/benny_workflow.py) + [README.md](../antigravity/automations/README.md) | 翻訳済み `automations/benny/` 本体を壊さず、`run_workflow`（`agent` / `parallel` / `phase`）＋ `schedule` cron 実行へ適応 |
| `/add-plugin pstack` | [antigravity/install.ps1](../antigravity/install.ps1) / [antigravity/install.sh](../antigravity/install.sh) / `agy plugin install` | コマンド一発での検証・導入・ワークスペース配置を実現 |
| `README.md`（本家 `pstack` README の日本語訳） | [README.md](../README.md)（`ystack` ネイティブ版）＋ [docs/UPSTREAM_README.ja.md](./UPSTREAM_README.ja.md)（翻訳版アーカイブ） | `antigravity` ブランチの顔として `ystack` 自身のアーキテクチャ・導入手順を前面に構築 |

### 2.2 ツール・ランタイム機能の対応（要約）

詳細は [antigravity/harness.md](../antigravity/harness.md) を参照してください。

| Cursor | Antigravity |
|---|---|
| `Task`（単独委譲） | `invoke_subagent`（`TypeName: "yu-agent" / "poteto-agent" / "research" / "comment-sicko" / "self"`） |
| `Task`（多並列ファンアウト・多段パイプライン） | `run_workflow`（Python スクリプト：`agent`, `parallel`, `pipeline`, `phase`） |
| `AskQuestion` | `ask_question` |
| `todolist` | `update_steps` |
| `environment: "cloud"` / `"local"` | `Workspace: "share"`（worktree 相当）または `"branch"`（独立クローン） / `"inherit"` |
| `readonly: true` | `TypeName: "research"`（読み取り専用サンドボックス） |
| `resume` | `send_message`（`Recipient: "<conversationId>"`） |
| `/loop` | `schedule` ツール（タイマー／cron）または `/goal`・`/schedule` |
| `~/.cursor/projects/<slug>/agent-transcripts/` | `<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` |

---

## 3. Planner × Executor アーキテクチャ（`/yu-mode` / `/yu=mode`）

```mermaid
flowchart LR
  User["ユーザー依頼 (/yu-mode または /yu=mode)"] --> Planner["Planning Turn (Planner モデル)"]
  Planner -->|"read_file / research / 設計・型確定 / Re-plan条件策定"| ExitPlan["exit_plan_mode"]
  ExitPlan --> Executor["Execution Turn (Executor モデル)"]
  Executor -->|"update_steps + 並列バッチ編集 + yu-agent / run_workflow"| Verify["実物検証 (Prove It Works)"]
  Executor -->|"Re-plan if 該当 / 2回連続失敗 / [plan review due]"| EnterPlan["enter_plan_mode"]
  EnterPlan --> Planner
  Verify -->|"検証合格"| Done["根拠付き完了報告"]
```

- **Planner が担うもの**: 読み取り専用調査、22 プレイブックからの選定、データ構造・型・境界（`architect`）の確定、並列ワーカー間のファイル境界分離、検証コマンドと `Re-plan if:` の明文化。
- **Executor が担うもの**: `update_steps` による進捗可視化、並列バッチでのファイル編集とコマンド実行、`yu-agent` / `comment-sicko` / `run_workflow` の起動とリアクティブ待機、計画外の状況や2回失敗時の即座の `enter_plan_mode` 差し戻し。

---

## 4. 検証と外部ホスティング

- **プラグイン検証コマンド**:
  ```powershell
  agy plugin validate . --strict --json
  ```
- **ワンコマンド導入**:
  ```powershell
  powershell -NoProfile -ExecutionPolicy Bypass -File .\antigravity\install.ps1
  ```
- **外部ホスティング選択肢（リポジトリは private のまま維持）**:
  - 詳細は [antigravity/hosting/README.md](../antigravity/hosting/README.md) を参照してください（Cloudflare Pages + Access、Tailscale Serve、`agy` 向けプライベート `.zip` / `marketplace.json` 配布）。
