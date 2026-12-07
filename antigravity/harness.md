# Antigravity ハーネス対応表（`antigravity/harness.md`）

`ystack` に同梱されている翻訳済みスキル（`skills/*/SKILL.md`）およびプレイブック（`skills/poteto-mode/playbooks/*.md`）は、将来の `upstream → ja → antigravity` マージ競合を最小限に抑えるため、本文中に Cursor の名称を残しています。  
Antigravity 上でこれらのスキル・プレイブックを実行する際は、セッション開始時に本ファイルを1回読み込み、以下の対応表に従って Antigravity のネイティブツール・サブエージェント・パスへ読み替えてください。

---

## 1. ツール対応表

| Cursor の記述 | Antigravity での実行手段 |
|---|---|
| `Task`（単独・少数の委譲） | `invoke_subagent` |
| `Task`（多数ファイルのファンアウト、多段パイプライン、`swarm` / `arena` / `interrogate`） | `run_workflow`（Python ワークフローの `agent`、`parallel`、`pipeline`、`phase`）または複数 `invoke_subagent` の並列発行 |
| `AskQuestion` | `ask_question`（単純な Yes/No は通常テキストで質問） |
| todolist を開く／ステップをコピーする | `update_steps`（3〜8個の短いステップを最初のツール呼び出しと並列で登録・更新） |
| `Read` / `Write` / `StrReplace` | `read_file` / `write_file` / `edit_file` |
| `Shell` / `Bash` | `run_command`（常駐プロセスは `IsDaemon: true`、長時間待機は `NotificationTimeoutSeconds`、管理は `manage_task`） |
| `WebSearch` | `search_web` |
| `/loop`（定期監視・継続実行） | `schedule` ツール（`DurationSeconds` または `CronExpression`）または `/goal`・`/schedule` スラッシュコマンド |
| 別の pstack スキル（`/name` または **name** スキル） | `<ystack>/skills/<name>/SKILL.md` を `read_file` で読んで従う |
| 計画の確定と実行への移行 | `exit_plan_mode`（Planner → Executor） |
| 計画の見直し・前提崩壊時の差し戻し | `enter_plan_mode`（Executor → Planner） |

---

## 2. サブエージェント引数対応表

| Cursor の記述 | Antigravity での指定 |
|---|---|
| `subagent_type: "poteto-agent"`（`/yu-mode`・`ystack` 実行中） | `TypeName: "yu-agent"`（本家 `pstack` の `poteto-agent` と衝突しない専用名） |
| `subagent_type: "generalPurpose"` | `TypeName: "self"` |
| `subagent_type: "comment-sicko"` | `TypeName: "yu-comment-sicko"`（本家 `pstack` の `comment-sicko` と衝突しない専用名） |
| `readonly: true` | `TypeName: "research"`（読み取り専用・ネットワーク無効サンドボックスで実行） |
| `readonly: false` | `TypeName: "yu-agent"` / `"self"` |
| `environment: "cloud"` | `Workspace: "share"`（git worktree 相当の共有リポジトリ）または `Workspace: "branch"`（独立クローン） |
| `environment: "local"` | `Workspace: "inherit"` |
| `run_in_background: true` | 省略可（`invoke_subagent` は標準でバックグラウンド実行し、完了時に自動通知されるためポーリング不要） |
| `resume` | `send_message`（`Recipient: "<conversationId>"`） |
| `file_attachments` | `Prompt` 内に絶対ファイルパスを明記する |

---

## 3. モデルと Planner / Executor 分担の対応表

Antigravity では Cursor の固定モデルスラッグをそのまま渡すのではなく、**Orchestrator の二段階分担（Planner × Executor）** と `invoke_subagent` の `Model` ティア（`inherit` / `pro` / `flash` / `flash_lite`）へマッピングします。

| Cursor の役割・スラッグ | Antigravity での割り当て |
|---|---|
| 高難度の設計・調査・判断（`claude-opus-5-5-xhigh-fast` 等） | **Planning Turn の Planner モデル**で設計と判断を完結させる。Executor 側からの委譲は `Model: "inherit"`（必要時のみ `"pro"`） |
| 実装・検証・定型バッチ（`claude-opus-5-5-high-fast` 等） | **Execution Turn の Executor モデル**の並列バッチ実行、または `invoke_subagent`（`Model: "inherit"` / `"flash"`） |
| 広域の読み取り専用コードベース調査 | `TypeName: "research"`、`Model: "flash"` または `"inherit"` |
| 大量の機械的チェック・軽量タスク | `Model: "flash"` または `"flash_lite"` |
| `auto` または `inherit-parent` | `Model: "inherit"`（または省略） |
| `~/.cursor/rules/pstack-models.mdc`（`/setup-pstack` 出力先） | ワークスペース単位は `.agents/rules/ystack-models.md`、グローバルは `~/.gemini/config/GEMINI.md` に記載 |

> **重要**: `agents/*.md` の frontmatter に Cursor 固有のモデルスラッグ（`claude-opus-5-5-xhigh-fast` 等）を書くと Antigravity のプラグインローダーがエージェントをスキップします。`ystack` の `agents/` では `model:` を省略し、実行時に `invoke_subagent` の `Model` パラメータまたは親モデル継承で制御します。また、`tools:` を省略すると Antigravity は読み取り専用の最小ツールセットしか付与しないため、`subagent: true`、`mainAgent: false`、`tools: [...]` を必ず明記してください。

---

## 4. パス・トランスクリプト対応表

| Cursor のパス | Antigravity のパス |
|---|---|
| `.cursor/skills/`、`~/.cursor/skills/` | `.agents/skills/`、`~/.gemini/config/skills/` |
| `~/.cursor/plugins/`、`.cursor-plugin/plugin.json` | `~/.gemini/config/plugins/ystack/`、`.agents/plugins/ystack/`、`plugin.json` |
| `.cursor/rules/*.mdc`・`.cursor/rules/**`・`CLAUDE.md` | `GEMINI.md`、`AGENTS.md`、`.agents/rules/*.md`、プラグイン同梱の `rules/AGENTS.md` |
| `~/.cursor/projects/<slug>/agent-transcripts/` | `<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl`（および `transcript_full.jsonl`） |
| 一時スクリプト・中間成果物 | `<appDataDir>/brain/<conversation-id>/scratch/` |
| ユーザー向けレポート・計画アーティファクト | `<appDataDir>/brain/<conversation-id>/`（`ArtifactMetadata` 付き `write_file`） |

---

## 5. Cursor 専用機能の代替・スキップ方針

| Cursor 専用機能 | Antigravity での扱い |
|---|---|
| Cursor Automations（`api2.cursor.sh/automations`、`update_state`） | `antigravity/automations/benny_workflow.py`（`run_workflow`）および `schedule` ツールへ代替。Cursor API 呼び出し自体は `Skipped in Antigravity: <step>. Cursor Automations API is Cursor-only.` と1行記してスキップします。 |
| Bugbot（Cursor 組み込み起動） | GitHub PR 上のコメント自体は通常の `gh` コマンドでトリアージします。Bugbot 固有の起動・設定ステップは1行記してスキップします。 |
| 組み込み PR ツール | `gh pr create` / `gh pr view` / `gh pr checks` 等の CLI を使用します。 |
| `/deslop`・`control-cli`・`control-ui`（`cursor-team-kit`） | プロジェクト固有の検証スキルや `unslop` / `no-comments` / `/browser` で代替します。 |

---

## 6. Antigravity スラッシュコマンドとの組み合わせ

- `/plan` + `/yu-mode`: 複雑な設計タスクで対話的に計画を練り上げてから実行へ移行します。
- `/grill-me` + `/yu-mode`: 仕様の曖昧さをインタビュー形式で潰してから Planner 計画を確定させます。
- `/goal` + `/yu-mode`: 夜間実行や長時間タスクでゴール達成まで粘り強く自律実行します。
- `/schedule` + `antigravity/automations/`: 定期トリアージや監視タスクを cron 実行します。
- `/compact`: 長期セッションでコンテキストを圧縮します。
- `/learn`: 解決したパターンや修正ルールを永続化します。
