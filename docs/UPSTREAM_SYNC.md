# Upstream 同期手順（`UPSTREAM_SYNC.md`）

本リポジトリは [`cursor/plugins`](https://github.com/cursor/plugins) モノレポ内の `pstack/` ディレクトリから `git subtree split --prefix=pstack` によって履歴を抽出したフォークです。  
本家（upstream）の更新を継続的に取り込む際は、共通履歴を維持するために必ず以下の手順に従ってください。

> **上流更新の検知と補助スクリプト**  
> - **自動検知（`.github/workflows/check-upstream.yml`）**：週1回（毎週月曜朝）および手動実行で本家 `pstack/` の更新を検知し、差分がある場合のみ追跡 Issue（オープン中の同名 Issue がある場合はコメント）で通知して `.github/upstream-watch.json` を更新します。CI での自動マージや翻訳は行いません。  
> - **ローカル同期補助（`tools/sync-upstream/`）**：セクション 2 の `upstream` 取り込みと差分一覧の出力は、`tools/sync-upstream/sync-upstream.sh`（Bash）または `tools/sync-upstream/sync-upstream.ps1`（PowerShell）で実行できます。

---

## 1. ブランチ構成と前提

| ブランチ | 役割 | 運用ルール |
|---|---|---|
| `upstream` | 本家 `cursor/plugins` の `pstack/` を英語・未改変のままミラー | **直接コミット禁止**。`git subtree split` の結果だけを `--ff-only` で取り込む |
| `ja` | `upstream` から分岐。日本語化専用（デフォルトブランチ） | 日本語訳・フォーク向けメタデータ（`plugin.json` 等）のみを管理 |
| `antigravity` | `ja` から分岐。Antigravity 向け最適化を行う最終成果物 | Antigravity 固有の調整・追加ファイルのみを管理 |

リモート設定：

- `origin`: 本フォークリポジトリ（`https://github.com/y-moriya/ystack.git`）
- `upstream-src`: 本家モノレポ（`https://github.com/cursor/plugins.git`、push URL は `DISABLED` に設定済み）

---

## 2. upstream 更新の取り込み手順

### 2.1 事前確認と取り込み前の位置記録

作業ツリーがクリーンであることを確認し、更新前の `upstream` ブランチのコミットハッシュを記録します。

**PowerShell:**
```powershell
git status --short
$oldUpstream = git rev-parse upstream
Write-Output "OLD_UPSTREAM=$oldUpstream"
```

**Bash:**
```bash
git status --short
OLD_UPSTREAM=$(git rev-parse upstream)
echo "OLD_UPSTREAM=$OLD_UPSTREAM"
```

### 2.2 本家履歴の取得と `upstream` ブランチへの取り込み

`upstream-src` の `main` を取得し、`pstack/` の履歴を `git subtree split` で抽出して `upstream` に早送り（`--ff-only`）マージします。

**PowerShell:**
```powershell
git fetch upstream-src main
$splitSha = git subtree split --prefix=pstack upstream-src/main
git checkout upstream
git merge --ff-only $splitSha
```

**Bash:**
```bash
git fetch upstream-src main
SPLIT_SHA=$(git subtree split --prefix=pstack upstream-src/main)
git checkout upstream
git merge --ff-only "$SPLIT_SHA"
```

> **補足（別クローンで split する場合）**  
> 別ディレクトリに `cursor/plugins` をクローンして `git subtree split --prefix=pstack -b pstack-upstream` を実行した場合は、そのリポジトリから `git fetch <別クローンパス> pstack-upstream` して `git checkout upstream && git merge --ff-only FETCH_HEAD` で同じ結果が得られます。

### 2.3 新規追加・変更・削除されたスキルの確認

取り込み前後の差分（`$oldUpstream..upstream` / `$OLD_UPSTREAM..upstream`）から、新規追加された未翻訳スキルや変更・削除されたスキルを一覧化します。

**新規追加されたスキル（未翻訳候補）:**
```bash
git diff --name-only --diff-filter=A "$OLD_UPSTREAM..upstream" -- 'skills/*/SKILL.md'
```

**変更されたスキル（再翻訳・差分反映が必要）:**
```bash
git diff --name-only --diff-filter=M "$OLD_UPSTREAM..upstream" -- 'skills/*/SKILL.md'
```

**削除されたスキル:**
```bash
git diff --name-only --diff-filter=D "$OLD_UPSTREAM..upstream" -- 'skills/*/SKILL.md'
```

**参考：`ja` ブランチと最新 `upstream` の間に取り込まれていないスキル全体を確認する場合:**
```bash
git diff --name-only --diff-filter=A ja..upstream -- 'skills/*/SKILL.md'
```

スキル以外の変更（`agents/`、`docs/`、`plugin.json`、`.cursor-plugin/plugin.json`、スキル配下の補助ファイルなど）も合わせて確認します：

```bash
git diff --stat "$OLD_UPSTREAM..upstream"
```

*(PowerShell では `"$OLD_UPSTREAM..upstream"` の代わりに `"$oldUpstream..upstream"` を指定してください。)*

---

## 3. `upstream → ja → antigravity` の順にマージする

必ず下流方向の一方通行で順番にマージします。

### 3.1 `upstream → ja`

```bash
git checkout ja
git merge upstream
```

1. コンフリクトが発生した場合は解消する（`plugin.json` / `.cursor-plugin/plugin.json` / `README.md` などフォーク側で変更している箇所に注意）。
2. 本家の `version` が上がっていたら、`plugin.json` と `.cursor-plugin/plugin.json` の `version` を `<本家バージョン>-ja.1` 形式に更新し、`name`（`pstack-ja`）・`homepage`・`repository` がフォーク向けのままであることを確認する。
3. セクション 2.3 で特定した新規追加・更新スキルを `docs/GLOSSARY.md` に沿って翻訳する（1スキル＝1コミット推奨）。
   - 変更されたスキルの翻訳反映では、英語で変更されていない段落の既存訳はそのまま残し、差分に対応する部分だけ訳を更新する。全文の訳し直しはしない（訳文の揺れとレビュー負荷を防ぐため）。
   - 翻訳の確認には同梱の横並びレビューサイト（`tools/review-site`）を使える。

### 3.2 `ja → antigravity`

```bash
git checkout antigravity
git merge ja
```

1. コンフリクトが発生した場合は解消する。
2. 新規追加・変更されたスキルやエージェント定義に Cursor 固有仕様が含まれる場合、Antigravity 向け最適化を行い `docs/ANTIGRAVITY.md` の対応表を更新する。

### 3.3 `origin` へプッシュ

3ブランチすべてを `origin` へプッシュします。**絶対に `upstream-src` へはプッシュしないでください。**

```bash
git push origin upstream ja antigravity
```

---

## 4. 注意事項

- **`upstream` ブランチへ直接コミットしない**：改変は必ず `ja` または `antigravity` で行います。
- **Shallow fetch（`--depth=...`）を使わない**：履歴が欠けると `git subtree split` が別ハッシュを生成し、共通履歴が壊れてマージ不能になります。
- **本家リポジトリへの push / PR 禁止**：`upstream-src` は読み取り専用（push URL は `DISABLED`）として運用します。
