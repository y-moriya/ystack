---
name: update-ystack
description: "[ystack] インストール済みの ystack プラグインをコマンド一発で最新化し、/yu-mode 起動時の自動アップデート（auto_update）の ON/OFF やチェック間隔を設定する。/update-ystack、ystack のアップデート、自動アップデート設定時に使用。"
---

# Update ystack (`/update-ystack`)

インストール済みの `ystack` プラグインを最新化し、`/yu-mode` 起動時に自動アップデートを実行する `auto_update` 設定を管理するスキルである。本家 `pstack` の設定やディレクトリには触れない。

## スクリプトの解決

このスキルはインストール先プラグイン配下の `../../antigravity/scripts/update.mjs`（リポジトリ相対で `antigravity/scripts/update.mjs`）を実行して動作する。Windows（PowerShell）では `../../antigravity/update.ps1`、macOS / Linux / WSL では `../../antigravity/update.sh` も利用できる。

## 実行手順

1. ユーザーの依頼内容を判別する。
   - 現在の設定や更新有無の確認のみ → `--check` および `config --show` を実行する。
   - `auto_update` の有効化または無効化 → `config --auto-update on` または `config --auto-update off` を実行する（チェック間隔指定時は `--interval <minutes>` を併記する）。
   - プラグイン本体の手動アップデート → 引数なしで `update.mjs` を実行する（または `update.ps1` / `update.sh` を実行する）。
2. `run_command` で対象プラグインルートを明示して `node <plugin_root>/antigravity/scripts/update.mjs ...` を実行する。
   - グローバル導入の標準パスは `~/.gemini/config/plugins/ystack` である。
   - ワークスペースローカル導入（`<repo>/.agents/plugins/ystack`）で実行する場合は `--target <repo>/.agents/plugins/ystack` と `--workspace <repo>` を渡す。
3. 実行結果のバージョン変化・コミット短縮 SHA・`auto_update` 状態・設定ファイルパス（`~/.gemini/config/ystack-config.json`）を簡潔に報告する。更新が反映された場合は、以降のファイル読み込みおよび次ターンから新しいスキル定義が有効になることを添える。

## 主なコマンド例

```bash
# 最新化（.git 有無を自動判別して git pull またはキャッシュ同期）
node <plugin_root>/antigravity/scripts/update.mjs

# 更新の有無だけ確認
node <plugin_root>/antigravity/scripts/update.mjs --check

# /yu-mode 起動時の自動アップデートを ON / OFF にする
node <plugin_root>/antigravity/scripts/update.mjs config --auto-update on
node <plugin_root>/antigravity/scripts/update.mjs config --auto-update off

# チェック間隔（分）を変更して現在設定を表示（0 で毎回チェック）
node <plugin_root>/antigravity/scripts/update.mjs config --interval 30 --show
```
