# ystack Antigravity プラグインルール

このプロジェクトまたはユーザー環境では **ystack**（pstack 日本語・Antigravity 最適化版）プラグインが有効になっている。

## エントリーポイントのルーティング

- ユーザーが `/yu-mode`、`/yu=mode`、`yu-mode`、`yu=mode` を入力したとき、または Antigravity 向けの厳格なエンジニアリング作業を依頼したときは、必ず `skills/yu-mode/SKILL.md` を読み込み、その手順に従う。
- ユーザーが `/poteto-mode` を明示的に入力したときは、`skills/poteto-mode/SKILL.md` と `antigravity/harness.md` を併読して従う。
- 特定のスキル（`/architect`、`/arena`、`/swarm`、`/interrogate`、`/tdd`、`/how`、`/why`、`/no-comments` 等）が直接指定されたときは、該当する `skills/<name>/SKILL.md` を読み込み、`antigravity/harness.md` の対応表で Antigravity のツール名・パスへ読み替えて実行する。

## Planner × Executor 分担の原則

Antigravity の二段階オーケストレーター（Plan Mode / Execution Mode）を前提として役割を分離する。

1. **Planning Turn（Planner）**: 読み取り専用で調査を完了し、プレイブックと適用原則を選定し、データ構造・型・境界・並列分割単位・検証コマンド・`Re-plan if:` 条件まで確定したうえで `exit_plan_mode` で引き渡す。
2. **Execution Turn（Executor）**: `update_steps` で計画ステップを可視化し、独立した読み取り・編集・検証を並列バッチ実行する。独立した並列作業は `invoke_subagent`（`yu-agent` / `poteto-agent` / `research` / `comment-sicko`）または `run_workflow` に委譲する。計画外判断・同一ゲートでの2回失敗・`Re-plan if:` 条件に該当した場合は即座に `enter_plan_mode` で Planner に差し戻す。

## Cursor 名称の読み替え

翻訳済みスキル・プレイブック内に残る Cursor 固有のツール名（`Task`、`AskQuestion`、`todolist`）、設定パス（`~/.cursor/rules/pstack-models.mdc`）、モデルスラッグ、`/loop` などの記述は、必ずプラグインルート直下の `antigravity/harness.md` に従って Antigravity のネイティブ機能へ読み替えること。
