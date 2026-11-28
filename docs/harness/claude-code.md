# Claude Code での pstack

pstack のスキルは Cursor の名称を使用しています。Claude Code では、セッションごとに1回このファイルを読み込み、スキル内の各 Cursor 名称を以下の表で読み替えてください。`<pstack>` は `skills/` と `docs/` を格納しているフォルダーを指します。対応表に行が存在しない Cursor フィールドは省略し、その旨を明記してください。ツールスキーマが拒否するフィールドや値は決して渡さないでください。

## ツール

| Cursor | Claude Code |
| --- | --- |
| `Task` | `Agent` |
| `AskQuestion` | `AskUserQuestion`。`-p` モードでは存在しないため、プレーンテキストで質問してください。 |
| todolist を開く、またはステップを todolist ツールへコピーする | セッションで提供されている場合は `TodoWrite` を使用します。ない場合は回答内にリストを保持し、各フェーズで更新してください。 |
| 別の pstack スキルを実行する（`/name` または「**name** スキル」） | `<pstack>/skills/<name>/SKILL.md` を `Read` して従います。`Skill` ツールはほとんどの pstack スキルを拒否します。ユーザーに入力方法を案内するときは `/pstack:<name>` と記載してください。 |
| `Grep`、`Glob` | セッションに `Grep` や `Glob` がない場合は `Bash` で `rg` を使用します。 |

## サブエージェントフィールド

| Cursor | Claude Code |
| --- | --- |
| `subagent_type: generalPurpose` | `subagent_type: "general-purpose"` |
| `poteto-agent`、`comment-sicko` | `pstack:poteto-agent`、`pstack:comment-sicko` |
| `poteto-agent` のファイル内の `model:` 行 | ここには Cursor のスラッグが書かれています。`pstack:poteto-agent` を起動するすべての `Agent` 呼び出しでは、そのスラッグが API に渡らないよう、Models 表で読み替えた `model` と `effort` を渡してください。 |
| `readonly: true` | `subagent_type: "Explore"`。これには `Bash` が残るため、ブリーフにも「ファイルを編集しないこと」と明記し、終了後に `git status` を確認してください。 |
| `readonly: false` | `general-purpose`。セッションの MCP サーバーをそのまま保持します。 |
| `environment: "cloud"` | `isolation: "worktree"`。ワーカーがチェックアウトするブランチまたはコミットを指定してください。 |
| `environment: "local"` | 省略します。 |
| `cloud_base_branch: <b>` | 最初に `<b>` をチェックアウトするようワーカーに指示します。 |
| `run_in_background: true` | 省略します。サブエージェントはデフォルトでバックグラウンド実行され、完了時に通知されます。 |
| `resume` | 新しいエージェントを起動し、以前の結果をそのブリーフへ貼り付けます。 |
| `file_attachments` | ブリーフ内にパスを列挙します。 |

## モデル（Models）

| Cursor | Claude Code |
| --- | --- |
| `claude-<family>-<version>-<effort>[-fast]`（例：`claude-opus-5-5-xhigh`） | `model: "opus"` および `effort: "xhigh"`。`model` に指定できるのは `opus`、`sonnet`、`haiku`、`fable` のみです。`-fast` は除きます。 |
| `gemini-*` またはその他の非 Claude スラッグ | エージェントがセッションのモデルで動くよう `model` を省略し、その旨を伝えます。 |
| `auto` または `inherit-parent` | `model` を省略します。 |
| `pstack-models.mdc` ルール、`~/.cursor/rules/pstack-models.mdc` | `~/.claude/rules/pstack-models.md`。Claude Code はすべての新規セッションでこれを読み込むため、各役割の行はすでにコンテキストに入っています。入っていない場合はファイルを読み込んでください。ファイルまたは役割の行が欠けている場合は、スキルのデフォルトスラッグを使用します。 |
| 役割の値 `<model> <effort>`（例：`opus high`） | `model: "opus"` および `effort: "high"`。 |

## setup-pstack

Claude Code は `~/.claude/rules/` 配下のすべての `.md` ファイルを新規セッションごとに読み込むため、`setup-pstack` はそこへルールを書き込みます。手順には次の変更を適用して従ってください：

- 検出（Detect）。検出されるモデルは、`Agent` ツールスキーマが列挙する `model` 値と、それぞれの `effort` 値から得られる effort の組み合わせです。実モデルは `opus xhigh` のように `<model> <effort>` 形式で書き込みます。最後のトークンが effort になるため、推論バジェットの手順はそのまま動作します。
- デフォルト（Defaults）。各デフォルトスラッグを上の表で読み替えます：`claude-opus-5-5-xhigh-fast` は `opus xhigh`、`claude-opus-5-5-high-fast` は `opus high`、`claude-fable-5-2-high` は `fable high`、`gemini-4-neon-xhigh` は `inherit-parent` になります。
- 書き込み（Write）。`~/.claude/rules/pstack-models.md` へ frontmatter なしで、コメント行、`# budget` 行、ステップ5の役割ごとの1行の順に書き込みます。ファイル全体を上書きしてください。役割の行を `CLAUDE.md` や `AGENTS.md` に書いてはいけません。

## パス

| Cursor | Claude Code |
| --- | --- |
| `.cursor/skills/`、`~/.cursor/skills/` | `.claude/skills/`、`~/.claude/skills/` |
| `~/.cursor/plugins/`、`.cursor-plugin/plugin.json` | `~/.claude/plugins/`、`.claude-plugin/plugin.json` |
| `.cursor/rules/*.mdc`、常時適用ルール | `CLAUDE.md`、または `CLAUDE.md` が存在しない場合は `AGENTS.md`。Claude Code は `.mdc` ファイルを読み込みません。モデルルールは例外です。「モデル（Models）」を参照してください。 |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | そのファイルが存在する場合は `<pstack>/<path>`。プラグインにはスキル、`docs/guide/`、`README.md` が同梱されています。ローカルコピーを読み、フェッチはしないでください。ユーザーにリンクが必要な場合は URL を提示してください。 |
| `~/.cursor/projects/<slug>/agent-transcripts/` 内のトランスクリプト（会話履歴） | `~/.claude/projects/<slug>/<session>.jsonl`。スラッグはワークスペースパスの各 `/` と `.` を `-` に置き換えたもので、`/Users/you/proj` は `-Users-you-proj` になります。そのフォルダー直下で最も新しい `.jsonl` が現在のセッションです。`<session>/subagents/` フォルダーにはサブエージェントのトランスクリプトが入っています。このワークスペースのフォルダーだけを読んでください。 |

## Cursor 専用機能

Claude Code には Cursor Automations、Bugbot、Cursor クラウドエージェント、組み込み PR ツールがありません。ステップでそれらのいずれかが必要になった場合は、回答に `Skipped in Claude Code: <step>. <reason>.` という1行を入れてから、次のステップへ進んでください。停止したり、質問したり、リトライしたりしてはいけません。後続のステップが URL やキーなどスキップされたステップの生成物を必要とする場合は、プレースホルダーを残し、その行の中で名前を挙げてください。

| Cursor | Claude Code |
| --- | --- |
| Cursor Automations：ルーチン、`update_state` ルーチン呼び出し、`api2.cursor.sh/automations` Webhook、ルーチンウェイク、および `SendToUser` シークレットリクエスト | 上記の1行を記載してスキップします。 |
| Bugbot | GitHub PR 上の Bugbot コメントは通常のレビュースレッドであるため、ステップが指定する forge コマンドでトリアージしてください。PR に Bugbot のチェックやコメントがない場合は、Bugbot を起動・待機・設定するステップをスキップします。 |
| Cursor クラウドエージェント | `environment: "cloud"` は「サブエージェントフィールド」の通り worktree へ割り当てます。ダッシュボード上のステータスや専用マシンなど、クラウドエージェント自体を必要とするステップはスキップします。 |
| 組み込み PR ツール | `gh pr create` など、ステップが指定する forge コマンドを使用してください。これはスキップではないため、スキップ行は書きません。 |
