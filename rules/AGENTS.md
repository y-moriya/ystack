# ystack Antigravity プラグインルール

このプロジェクトまたはユーザー環境では **ystack**（pstack 日本語・Antigravity 最適化版）プラグインが有効になっている。

## エントリーポイントのルーティング

- ユーザーが `/yu-mode` または `yu-mode` を入力したとき、あるいは ystack スタイルでの厳格なエンジニアリング作業を依頼したときは、必ず `ystack` プラグイン配下の `skills/yu-mode/SKILL.md` を読み込み、その手順に従う。
- `/setup-ystack` が入力されたときは、`ystack` プラグイン配下の `skills/setup-ystack/SKILL.md` を読み込む。
- `/update-ystack` が入力されたときは、`ystack` プラグイン配下の `skills/update-ystack/SKILL.md` を読み込む。
- 特定のスキル（`/architect`、`/arena`、`/swarm`、`/interrogate`、`/tdd`、`/how`、`/why`、`/no-comments` 等）が `/yu-mode` 文脈または日本語で指定されたときは、`ystack` プラグイン配下（`[ystack]` ラベル付き）の `skills/<name>/SKILL.md` を優先して読み込み、`antigravity/harness.md` の対応表で Antigravity のツール名・パスへ読み替えて実行する。

## 既存 `pstack` プラグインとの並存ルール

同一環境に本家 `pstack` プラグイン（`~/.gemini/config/plugins/pstack/` や `~/.gemini/config/skills/setup-pstack/`）が導入済みの場合でも、衝突せず並存できるように以下を守る。

1. **スキルの識別**: `<skills>` 一覧に同名スキルが並ぶ場合、`[ystack]` プレフィックスおよび `.../plugins/ystack/skills/...` パスのスキルが `ystack` 版である。`/yu-mode` 実行時は必ず `ystack` 側のスキルとプレイブックを参照する。
2. **サブエージェントの分離**: `ystack` は専用名 **`yu-agent`** および **`yu-comment-sicko`** を使用する。本家 `pstack` の `poteto-agent` や `comment-sicko` を上書きせず、`/poteto-mode` が明示された場合も本家 `pstack` 側の動作を妨げない。
3. **設定ファイルの分離**: `ystack` のモデル設定は `.agents/rules/ystack-models.md`（または `~/.gemini/config/ystack-models.md`）に書き込み、`pstack` の `pstack-models.md` / `pstack-models.mdc` には触れない。

## Planner × Executor 分担の原則

Antigravity の二段階オーケストレーター（Plan Mode / Execution Mode）を前提として役割を分離する。

1. **Planning Turn（Planner）**: 読み取り専用で調査を完了し、プレイブックと適用原則を選定し、データ構造・型・境界・並列分割単位・検証コマンド・`Re-plan if:` 条件まで確定したうえで `exit_plan_mode` で引き渡す。
2. **Execution Turn（Executor）**: `update_steps` で計画ステップを可視化し、独立した読み取り・編集・検証を並列バッチ実行する。独立した並列作業は `invoke_subagent`（`yu-agent` / `research` / `yu-comment-sicko`）または `run_workflow` に委譲する。計画外判断・同一ゲートでの2回失敗・`Re-plan if:` 条件に該当した場合は即座に `enter_plan_mode` で Planner に差し戻す。

## Cursor 名称の読み替え

翻訳済みスキル・プレイブック内に残る Cursor 固有のツール名（`Task`、`AskQuestion`、`todolist`）、設定パス（`~/.cursor/rules/pstack-models.mdc`）、モデルスラッグ、`/loop` などの記述は、必ずプラグインルート直下の `antigravity/harness.md` に従って Antigravity のネイティブ機能へ読み替えること。
