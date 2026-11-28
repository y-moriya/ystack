# Antigravity オートメーション（`benny` の `run_workflow` + `schedule` 適応版）

本家の `automations/benny/` は Cursor Automations 専用のクラウド実行基盤（`api2.cursor.sh/automations`、`.cursor/automations/benny/`）を前提としています。  
Antigravity では、翻訳済みの `automations/benny/` 本体を改変せず、同じ2段階フロー（不具合トリアージ → 再現と修正）を **`run_workflow`（Python ワークフロー）＋ `schedule`（定期 cron 起動）** へ置き換えて利用します。

## 構成ファイル

- [benny_workflow.py](./benny_workflow.py): Antigravity の `run_workflow` ツールで実行できる2段階ワークフロー（Stage 1: トリアージ、Stage 2: 独立 `share` ワークスペースでの並列再現・修正）。

## 実行方法

### 1. 手動実行（`/yu-mode` またはチャットから指示）

```text
/yu-mode antigravity/automations/benny_workflow.py を run_workflow で実行し、直近の未対応 issue 一覧をトリアージして再現可能なバグを修正案 PR にまとめてください。
```

### 2. 定期実行（`/schedule` または `schedule` ツール）

Antigravity の `/schedule` コマンド（または `schedule` ツールの `CronExpression` + `IsDaemon: true`）を使って、定期的にワークフローを起動できます。

```text
/schedule 平日 9:00 (0 9 * * 1-5) に antigravity/automations/benny_workflow.py を実行して未処理のバグ報告をトリアージする
```

## Cursor 版 `automations/benny/` との対応

| Cursor 版 (`automations/benny/`) | Antigravity 版 (`antigravity/automations/`) |
|---|---|
| Cursor Automations クラウド定期実行 | `schedule` ツール（`CronExpression`、`IsDaemon: true`）または `/schedule` |
| `triage-issue-reports` ルーチン | `benny_workflow.py` の `phase("triage")` + `agent()` |
| `reproduce-and-fix-issues` ルーチン | `benny_workflow.py` の `phase("reproduce-and-fix")` + `parallel()`（`workspace="share"` で分離実行） |
| `update_state` ルーチン呼び出し | ワークフローの戻り値および artifact / GitHub Issue ラベルで状態管理 |
