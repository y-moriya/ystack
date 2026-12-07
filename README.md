# ystack

**Antigravity の Planner × Executor オーケストレーター向けに最適化された、日本語エンジニアリングスキル集です。**

`ystack` は、Lauren Tan（poteto）氏による [`cursor/plugins` の `pstack`](https://github.com/cursor/plugins/tree/main/pstack) を `git subtree split` で履歴ごとフォークし、全ドキュメント・全スキルを日本語化したうえで、**Google Antigravity** の二段階オーケストレーション（Plan Mode / Execution Mode）、`invoke_subagent`、`run_workflow`、`update_steps`、`schedule` に合わせて再設計したプラグインです。

> [!NOTE]
> 本家の英語履歴は `upstream` ブランチ、忠実な日本語訳は `ja` ブランチ、Antigravity 向け最終成果物はデフォルトの `antigravity` ブランチで管理しています。本家 README の忠実な日本語訳は [docs/UPSTREAM_README.ja.md](./docs/UPSTREAM_README.ja.md) を参照してください。

---

## 特徴

1. **Planner × Executor 分担専用エントリーポイント `/yu-mode`**
   - Antigravity の **Planning Turn（高推論 Planner）** と **Execution Turn（高速 Executor）** の分業を前提に設計しています。
   - Planner が調査・プレイブック選定・型とデータ構造設計・並列分割・`Re-plan if:` 条件まで確定し、Executor が `update_steps`・並列バッチ実行・`yu-agent`・`run_workflow` で最短ターン実装と実物検証をやり切ります。
2. **どこからでもコマンド一発で Antigravity へ導入**
   - 公開リポジトリのため、どの環境からでも `agy plugin install https://github.com/y-moriya/ystack` の1コマンドで導入できます。
   - `agy plugin validate --strict` でエラー 0・警告 0 を通過するネイティブプラグイン構造です。
3. **既存の `pstack` プラグインと完全並存**
   - サブエージェント名を `yu-agent`・`yu-comment-sicko` に分離し、モデル設定スキルも `/setup-ystack`（`ystack-models.md`）として分離しているため、本家 `pstack` がすでに導入されている環境でも衝突せずに並存できます。
   - 全 63 スキルの `description` に `[ystack]` を付与し、`<skills>` 一覧で `pstack` 側と一目で識別できます。
4. **VoidZero（`Vite+`）横並び翻訳レビューサイトを同梱**
   - `upstream` 原文と日本語訳をセクション・ブロック単位で横並び比較でき、静的ビルド（`vp build`）による外部ホスティングにも対応しています。

---

## Antigravity へのワンコマンド導入

### 方法 1: Antigravity CLI ネイティブ導入（最推奨・全 OS 共通）

```bash
agy plugin install https://github.com/y-moriya/ystack
```

### 方法 2: ワンライナースクリプト（検証付き・ワークスペース限定導入も可）

**Windows (PowerShell):**
```powershell
irm https://raw.githubusercontent.com/y-moriya/ystack/antigravity/antigravity/install.ps1 | iex
```

**macOS / Linux / WSL:**
```bash
curl -fsSL https://raw.githubusercontent.com/y-moriya/ystack/antigravity/antigravity/install.sh | bash
```

### オプション（ローカルクローンから実行する場合）

- **特定ワークスペースのみに導入**: `.\antigravity\install.ps1 -Workspace C:\path\to\repo`（Bash は `--workspace /path/to/repo`）で `<repo>/.agents/plugins/ystack` へ配置します。
- **導入と同時に自動アップデートを ON にする**: `-AutoUpdate`（Bash は `--auto-update`）を付与します。
- **既存 `pstack` との並存**: デフォルトで `pstack` とそのまま並存します（`pstack` を無効化したい場合のみ `-DisablePstack` / `--disable-pstack` を付与してください）。
- **プラグイン検証**: `agy plugin validate https://github.com/y-moriya/ystack --strict --json`

---

## アップデートと自動最新化（`auto_update`）

本家 `upstream` を含む `ystack` の更新を取り込んだ後、利用者側のインストール済み環境も1コマンドで最新化できます。

### コマンド一発で手動アップデート

**Windows (PowerShell):**
```powershell
irm https://raw.githubusercontent.com/y-moriya/ystack/antigravity/antigravity/update.ps1 | iex
```

**macOS / Linux / WSL:**
```bash
curl -fsSL https://raw.githubusercontent.com/y-moriya/ystack/antigravity/antigravity/update.sh | bash
```

Antigravity のチャット内から **`/update-ystack`** を実行して最新化・設定変更することもできます。ワークスペースローカル（`.agents/plugins/ystack`）を更新する場合は `-Workspace C:\path\to\repo`（Bash は `--workspace /path/to/repo`）を付けて実行してください。

### `/yu-mode` 起動時の自動アップデート（`auto_update`）

`hooks.json` の `PreInvocation` フックにより、`auto_update: true` を設定しておくと、`/yu-mode`（または `/ystack:yu-mode`）を送信したタイミングで更新チェックと自動最新化が走ります（デフォルトチェック間隔は 60 分、通常の雑談や2回目以降の内部呼び出しではスキップされます）。

**Windows (PowerShell) で更新＋ `auto_update` を有効化:**
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "$HOME\.gemini\config\plugins\ystack\antigravity\update.ps1" -AutoUpdate on
```

**Node.js CLI（全 OS 共通）で切り替え:**
```bash
node ~/.gemini/config/plugins/ystack/antigravity/scripts/update.mjs config --auto-update on
node ~/.gemini/config/plugins/ystack/antigravity/scripts/update.mjs config --auto-update off
```

設定は `~/.gemini/config/ystack-config.json`（ワークスペース単位の上書きは `<repo>/.agents/ystack-config.json`）に保存され、プラグインの再インストール後も維持されます。

### すでにインストール済みの旧環境から追随する手順

旧バージョン（`hooks.json` と `update.ps1` / `update.sh` 導入前）がすでにインストールされている環境では、最初の1回だけ上記のワンライナー（`update.ps1` / `update.sh`）を実行して `hooks.json` とアップデーター本体を取り込んでください。`auto_update` も同時に有効化する場合は、以下の1コマンドを実行します。

**Windows (PowerShell):**
```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/y-moriya/ystack/antigravity/antigravity/update.ps1))) -AutoUpdate on
```

**macOS / Linux / WSL:**
```bash
curl -fsSL https://raw.githubusercontent.com/y-moriya/ystack/antigravity/antigravity/update.sh | bash -s -- --auto-update on
```

---

## アーキテクチャ：`/yu-mode` の Planner × Executor 連携

```mermaid
flowchart LR
  User["ユーザー依頼 (/yu-mode)"] --> Planner["Planning Turn (Planner)"]
  Planner -->|"読み取り調査 / プレイブック選択 / 型・境界設計 / Re-plan条件"| ExitPlan["exit_plan_mode"]
  ExitPlan --> Executor["Execution Turn (Executor)"]
  Executor -->|"update_steps / 並列バッチ編集 / yu-agent / run_workflow"| Verify["実物検証 (Prove It Works)"]
  Executor -->|"Re-plan if 該当 / 同一ゲート2回失敗 / 定期レビュー"| EnterPlan["enter_plan_mode"]
  EnterPlan --> Planner
  Verify -->|"検証通過"| Report["根拠付き完了報告"]
```

- **エントリーポイント**: [skills/yu-mode/SKILL.md](./skills/yu-mode/SKILL.md) / [skills/yu-mode/worker.md](./skills/yu-mode/worker.md)
- **モデル設定スキル**: [skills/setup-ystack/SKILL.md](./skills/setup-ystack/SKILL.md)（`/setup-ystack`）
- **アップデート管理スキル**: [skills/update-ystack/SKILL.md](./skills/update-ystack/SKILL.md)（`/update-ystack`）
- **Antigravity 読み替えハーネス**: [antigravity/harness.md](./antigravity/harness.md)
- **Cursor 要素との完全対応表**: [docs/ANTIGRAVITY.md](./docs/ANTIGRAVITY.md)

---

## クイックスタート（使い方）

Antigravity のチャットで `/yu-mode` を付けて依頼します。

```text
/yu-mode この PR にはアイドル時でも 750ms ごとにスクロールがずれるバグがある。まず再現し、根本原因を修正して実物検証して。
```

```text
/yu-mode 同期ストアの呼び出し元をすべて新しい非同期ストアへ移行して。Planner で境界と並列分割を決めてから一気に進めて。
```

```text
/yu-mode これから席を外す。テストが通るまで自律的に進めて、PR をレビュー可能な状態でまとめて。
```

Antigravity の標準スラッシュコマンドとも相性抜群です：

- `/grill-me` + `/yu-mode`: 仕様の曖昧さをインタビューで確定してから設計・実装へ進む
- `/goal` + `/yu-mode`: 長時間・夜間タスクをゴール達成まで粘り強く遂行する
- `/schedule` + [antigravity/automations/benny_workflow.py](./antigravity/automations/benny_workflow.py): 定期トリアージ・修正ワークフローを cron 実行する

---

## 同梱コンポーネント

### サブエージェント（2種・`pstack` と非衝突）

| サブエージェント | 用途 | 定義 |
|---|---|---|
| `yu-agent` | `/yu-mode` の Execution フェーズで Executor が起動する専用委譲ワーカー（`pstack` の `poteto-agent` と非衝突） | [agents/yu-agent.md](./agents/yu-agent.md) |
| `yu-comment-sicko` | レビュー前のコメント監査エージェント（`/no-comments` 経由で起動、`pstack` の `comment-sicko` と非衝突） | [agents/yu-comment-sicko.md](./agents/yu-comment-sicko.md) |

### プラグインルール（自動適用）

- [rules/AGENTS.md](./rules/AGENTS.md): プラグイン有効時に自動ロードされ、`/yu-mode` ルーティング、`pstack` との並存ルール、Planner × Executor 分担、[antigravity/harness.md](./antigravity/harness.md) 読み替えを常時適用します。

### プレイブック（22種）

すべて [skills/poteto-mode/playbooks/](./skills/poteto-mode/playbooks/) に日本語化済みで収録されており、`/yu-mode` から Planner × Executor 分担マトリクス経由で利用します。

<details>
<summary>全 22 プレイブック一覧</summary>

| プレイブック | 用途 |
|---|---|
| [investigation](./skills/poteto-mode/playbooks/investigation.md) | 読み取り専用の調査・仕組み解明 |
| [bug fix](./skills/poteto-mode/playbooks/bug-fix.md) | 再現 → 二分探索で根本原因特定 → 最小修正 → 実物検証 |
| [perf issue](./skills/poteto-mode/playbooks/perf-issue.md) | 計測ベースラインに基づく性能ボトルネック改善 |
| [hillclimb](./skills/poteto-mode/playbooks/hillclimb.md) | 単一指標を仮説検証ループで科学的に改善 |
| [runtime forensics](./skills/poteto-mode/playbooks/runtime-forensics.md) | 計装によるライブ症状（リーク・CPU スピン等）の診断 |
| [trace forensics](./skills/poteto-mode/playbooks/trace-forensics.md) | cpuprofile・trace・ヒープスナップショットの解析 |
| [feature](./skills/poteto-mode/playbooks/feature.md) | データ構造・型を起点とした新機能実装 |
| [refactoring](./skills/poteto-mode/playbooks/refactoring.md) | 振る舞いを保持した構造・形状の改善 |
| [prototype](./skills/poteto-mode/playbooks/prototype.md) | 設計分岐を実測で決着させる低コストなプロトタイプ検証 |
| [visual parity](./skills/poteto-mode/playbooks/visual-parity.md) | ピクセル単位での UI 等価性達成 |
| [authoring a skill](./skills/poteto-mode/playbooks/authoring-a-skill.md) | `SKILL.md` の作成・改善 |
| [eval](./skills/poteto-mode/playbooks/eval.md) | スキル・プロンプト変更のブラインド評価 |
| [babysit](./skills/poteto-mode/playbooks/babysit.md) | PR のコンフリクト解消・レビュー対応・CI 復旧 |
| [shipping](./skills/poteto-mode/playbooks/shipping.md) | グリーンなスタックの独立検証とボトムアップマージ |
| [autonomous run](./skills/poteto-mode/playbooks/autonomous-run.md) | 長時間タスクの自律完遂 |
| [autopilot-full](./skills/poteto-mode/playbooks/autopilot-full.md) | 独立 PR 群の並列構築・検証・マージ |
| [autopilot-stack](./skills/poteto-mode/playbooks/autopilot-stack.md) | マージを除いたスタック PR 群の並列構築・検証 |
| [session pickup](./skills/poteto-mode/playbooks/session-pickup.md) | 前セッションの仕掛かり作業の引き継ぎ |
| [pause safely](./skills/poteto-mode/playbooks/pause-safely.md) | 後から安全に再開できる状態での作業中断 |
| [multi-phase plan](./skills/poteto-mode/playbooks/multi-phase-plan.md) | 複数フェーズ・スタックド PR にまたがる大規模作業 |
| [worktree cleanup](./skills/poteto-mode/playbooks/worktree-cleanup.md) | 不要な worktree・古いシミュレータの安全な整理 |
| [opening a pr](./skills/poteto-mode/playbooks/opening-a-pr.md) | Conventional Commits・ブリーフィング本文による PR 作成 |

</details>

### スキル（63種：エントリーポイント・ワークフロー 39種 ＋ 原則 24種）

<details>
<summary>主なワークフロースキル一覧（39種）</summary>

| スキル | 概要 |
|---|---|
| [`/yu-mode`](./skills/yu-mode/SKILL.md) | **ystack 推奨エントリーポイント**。Antigravity の Planner × Executor 分担を徹底活用 |
| [`/setup-ystack`](./skills/setup-ystack/SKILL.md) | `ystack` 専用のモデル設定（`pstack` の設定ファイルと非衝突） |
| [`/update-ystack`](./skills/update-ystack/SKILL.md) | `ystack` 本体の手動更新と `/yu-mode` 起動時 `auto_update` の設定 |
| [`/poteto-mode`](./skills/poteto-mode/SKILL.md) | 本家互換のエントリーポイント |
| [`/poteto-help`](./skills/poteto-help/SKILL.md) | 状況に合うスキル・プレイブックを案内 |
| [`/architect`](./skills/architect/SKILL.md) | 実装前に型・シグネチャ・モジュール境界を設計 |
| [`/arena`](./skills/arena/SKILL.md) | N 個の並列実装候補を競わせ最良部分を統合 |
| [`/swarm`](./skills/swarm/SKILL.md) | N 並列ワーカーでの一括処理・統合レポート |
| [`/interrogate`](./skills/interrogate/SKILL.md) | 複数視点からの敵対的差分レビュー |
| [`/how`](./skills/how/SKILL.md) / [`/why`](./skills/why/SKILL.md) / [`/teach`](./skills/teach/SKILL.md) | 動作解説・設計経緯の調査・図解付き解説 |
| [`/recall`](./skills/recall/SKILL.md) / [`/ketchup`](./skills/ketchup/SKILL.md) / [`/ketchup-video`](./skills/ketchup-video/SKILL.md) | 文脈復元・差分キャッチアップ |
| [`/blast-radius`](./skills/blast-radius/SKILL.md) | 変更の影響範囲を実コード実行で証明 |
| [`/tdd`](./skills/tdd/SKILL.md) / [`/benchmark-checklist`](./skills/benchmark-checklist/SKILL.md) | 失敗テスト先行開発・ベンチマーク数値精査 |
| [`/no-comments`](./skills/no-comments/SKILL.md) / [`/no-prose`](./skills/no-prose/SKILL.md) / [`/unslop`](./skills/unslop/SKILL.md) / [`/technical-writing`](./skills/technical-writing/SKILL.md) / [`/bro`](./skills/bro/SKILL.md) | コメント監査・不要文章の削減・スロップ除去・技術文書品質・平易な言い換え |
| [`/typescript-best-practices`](./skills/typescript-best-practices/SKILL.md) | TypeScript 型設計ベストプラクティス |
| [`/in-your-own-words`](./skills/in-your-own-words/SKILL.md) / [`/sharpen`](./skills/sharpen/SKILL.md) / [`/reframe`](./skills/reframe/SKILL.md) | 目的の言い換え・プロンプト深化・課題の言語化 |
| [`/figure-it-out`](./skills/figure-it-out/SKILL.md) / [`/show-me-your-work`](./skills/show-me-your-work/SKILL.md) | 監査可能な独自プレイブック設計・意思決定 TSV ログ |
| [`/create-verification-skill`](./skills/create-verification-skill/SKILL.md) / [`/maintain-verification-skill`](./skills/maintain-verification-skill/SKILL.md) | プロジェクト固有の動作検証スキル生成・保守 |
| [`/create-formal-verification-skill`](./skills/create-formal-verification-skill/SKILL.md) / [`/maintain-formal-verification-skill`](./skills/maintain-formal-verification-skill/SKILL.md) / [`/statechart`](./skills/statechart/SKILL.md) | 形式検証・TLA+ 状態遷移図・Lean 4 証明の可視化 |
| [`/automate-me`](./skills/automate-me/SKILL.md) / [`/setup-pstack`](./skills/setup-pstack/SKILL.md) / [`/reflect`](./skills/reflect/SKILL.md) / [`/correct`](./skills/correct/SKILL.md) / [`/make-bot-ui`](./skills/make-bot-ui/SKILL.md) | 独自モード生成・モデル設定・振り返り学習・再発防止 |

</details>

<details>
<summary>全 24 原則スキル一覧（skills/principle-*）</summary>

- **Core**: [laziness-protocol](./skills/principle-laziness-protocol/SKILL.md) / [foundational-thinking](./skills/principle-foundational-thinking/SKILL.md) / [redesign-from-first-principles](./skills/principle-redesign-from-first-principles/SKILL.md) / [attack-the-premise](./skills/principle-attack-the-premise/SKILL.md) / [subtract-before-you-add](./skills/principle-subtract-before-you-add/SKILL.md) / [minimize-reader-load](./skills/principle-minimize-reader-load/SKILL.md) / [outcome-oriented-execution](./skills/principle-outcome-oriented-execution/SKILL.md) / [experience-first](./skills/principle-experience-first/SKILL.md) / [exhaust-the-design-space](./skills/principle-exhaust-the-design-space/SKILL.md) / [build-the-lever](./skills/principle-build-the-lever/SKILL.md)
- **Architecture**: [model-the-domain](./skills/principle-model-the-domain/SKILL.md) / [boundary-discipline](./skills/principle-boundary-discipline/SKILL.md) / [type-system-discipline](./skills/principle-type-system-discipline/SKILL.md) / [make-operations-idempotent](./skills/principle-make-operations-idempotent/SKILL.md) / [migrate-callers-then-delete-legacy-apis](./skills/principle-migrate-callers-then-delete-legacy-apis/SKILL.md) / [separate-before-serializing-shared-state](./skills/principle-separate-before-serializing-shared-state/SKILL.md)
- **Verification**: [prove-it-works](./skills/principle-prove-it-works/SKILL.md) / [fix-root-causes](./skills/principle-fix-root-causes/SKILL.md) / [sequence-verifiable-units](./skills/principle-sequence-verifiable-units/SKILL.md) / [test-behavior-not-implementation](./skills/principle-test-behavior-not-implementation/SKILL.md) / [explain-the-number](./skills/principle-explain-the-number/SKILL.md)
- **Delegation & Meta**: [guard-the-context-window](./skills/principle-guard-the-context-window/SKILL.md) / [never-block-on-the-human](./skills/principle-never-block-on-the-human/SKILL.md) / [encode-lessons-in-structure](./skills/principle-encode-lessons-in-structure/SKILL.md)

</details>

- 体系的な学習ガイド: [docs/guide/README.md](./docs/guide/README.md)

---

## VoidZero（Vite+）ドキュメントレビューサイトと外部ホスティング

`tools/review-site` に、`upstream` 原文と日本語訳を横並びで検証できる **VoidZero（`vite-plus` = Vite 8 + Rolldown + Vitest + Oxlint + Oxfmt）** 製レビューサイトを同梱しています。

```bash
pnpm --dir tools/review-site dev     # ローカル起動 (http://127.0.0.1:5173/)
pnpm --dir tools/review-site check   # Oxfmt + Oxlint + TypeScript 型チェック
pnpm --dir tools/review-site test    # Vitest ユニットテスト
pnpm --dir tools/review-site build   # 静的サイト出力 (tools/review-site/dist/)
```

外部ホスティング（Cloudflare Pages、GitHub Pages、Tailscale Serve 等）の手順は [antigravity/hosting/README.md](./antigravity/hosting/README.md) にまとめています。

GitHub Pages 公開版（`.github/workflows/deploy-review-site.yml` により `ja` / `antigravity` ブランチ更新時に自動デプロイ）：

- `upstream` 対 `ja`（純粋な日本語訳）: https://y-moriya.github.io/ystack/
- `upstream` 対 `antigravity`（Antigravity 最適化版）: https://y-moriya.github.io/ystack/antigravity/

---

## 3層ブランチ構成と Upstream 同期

| ブランチ | 役割 | 運用ルール |
|---|---|---|
| `upstream` | 本家 `cursor/plugins` の `pstack/`（英語・未改変）ミラー | **直接コミット禁止**。`git subtree split --prefix=pstack` の取り込み専用 |
| `ja` | `upstream` から分岐。日本語化専用 | 日本語訳・[docs/GLOSSARY.md](./docs/GLOSSARY.md)・レビューサイト管理 |
| `antigravity` | `ja` から分岐。Antigravity 最適化版（デフォルト・最終成果物） | `/yu-mode`、ネイティブ `plugin.json`、`agents/`、`rules/`、`antigravity/` を管理 |

- 本家更新の取り込み手順: [docs/UPSTREAM_SYNC.md](./docs/UPSTREAM_SYNC.md)（`upstream → ja → antigravity` の一方向マージ）
- 翻訳用語集・ガイドライン: [docs/GLOSSARY.md](./docs/GLOSSARY.md)
- Antigravity 最適化・対応表: [docs/ANTIGRAVITY.md](./docs/ANTIGRAVITY.md)

---

## ライセンス・謝辞

- 本リポジトリは [`cursor/plugins`](https://github.com/cursor/plugins)（`pstack/`）のフォークであり、原著作者 Lauren Tan 氏の [MIT License](./LICENSE)（Copyright (c) 2026 Lauren Tan）に従います。
