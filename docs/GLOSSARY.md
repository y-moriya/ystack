# 翻訳用語集・翻訳ガイドライン（`GLOSSARY.md`）

本ドキュメントは、`ystack`（`pstack-ja`）の `ja` ブランチにおける日本語化作業で、訳語と文体の統一性を保つための基準です。  
フェーズ2の翻訳作業では、すべてのファイルで本ガイドラインに従います。

---

## 1. 基本方針

1. **訳語の統一**：同じ概念・用語には、原則として本用語集で定めた同一の日本語訳を用います。
2. **構造の厳密な維持**：見出しレベル（`#` / `##` / `###`）、箇条書き・番号付きリスト、テーブルの列数・行数、`<details>` タグ、コードブロック、相対リンクは原文のまま維持します。
3. **1スキル＝1コミット**：スキル単位で作業を進め、コミットメッセージに対象スキル名を含めます（例：`docs(ja): translate poteto-mode skill (SKILL.md, worker.md)`）。

---

## 2. 文体ルール

対象ドキュメントの読み手に応じて、文体を使い分けます。

| 対象 | 想定読者 | 文体 | 方針 |
|---|---|---|---|
| `README.md`、`docs/` | 人間（開発者・運用者） | **です・ます調（敬体）** | 自然で読みやすい技術文書として訳す |
| `skills/`、`agents/`、`automations/` | エージェント（LLM） | **だ・である調（常体）** | 簡潔な平叙文・命令形を用い、長ダッシュ（`—`）や冗長な修飾を避ける |

---

## 3. 翻訳しない要素（原文維持ルール）

以下の要素は翻訳せず、原文の表記をそのまま残します。

- **コード・コマンド・フラグ・設定値**：CLI コマンド（`/add-plugin pstack`、`claude plugin update` 等）、フラグ（`run_in_background: true` 等）、設定ファイルパス（`~/.cursor/rules/pstack-models.mdc` 等）、コメント行（`# defaults: 3` 等）。
- **モデルスラッグ・推論レベル**：`claude-opus-5-5-xhigh-fast`、`claude-opus-5-5-high-fast`、`claude-fable-5-2-high`、`gemini-4-neon-xhigh`、`xhigh`、`high`、`-fast`、`inherit-parent`、`auto`。
- **スキル名・スラッシュコマンド・サブエージェント名・製品名**：`pstack`、`poteto-mode`、`/poteto-mode`、`architect`、`arena`、`swarm`、`interrogate`、`unslop`、`no-comments`、`technical-writing`、`tdd`、`poteto-agent`、`comment-sicko`、`Comment Sicko`、`generalPurpose`、`Cursor`、`Claude Code`、`Antigravity`、`benny` など。
- **YAML frontmatter のキーと識別子**：`name`、`disable-model-invocation`、`icon`、`color` などは原文のまま維持します。`description` のみ、英語のトリガー語（`poteto`、`/poteto-mode` 等）を残したまま日本語化します（YAML パースエラーを防ぐため、値の中に未クォートの半角コロン＋スペース `: ` を含めないこと）。
- **kebab-case でファイルパス／スキル名へ解決されるタイトル**：
  - `skills/poteto-mode/SKILL.md` の `## 原則（Principles）` 内にある原則タイトル（例：`**Laziness Protocol.**`、`**Sequence Work into Verifiable Units** (**principle-sequence-verifiable-units**).`）。
  - `## プレイブック（Playbooks）` 末尾のプレイブック名一覧（`Investigation, Bug fix, ... Opening a PR.`）。
- **プロトコル固定文言**：
  - `Read <path>/worker.md before anything else.`
  - `type(scope): subject`
  - PR 本文の見出し名：`Why`、`What changed`、`Scope`、`Tradeoffs`、`Blast Radius`、`Verification`
  - セッション上書きトリガー語例（`"Don't stop"` / `"going to bed"` / `"run until done"` / `"be fully autonomous"`）

> **見出しの相互参照について**  
> 他ファイルから英語セクション名（例：`Non-negotiables`、`Subagents`）で参照されている見出しは、`## 絶対条件（Non-negotiables）` のように日本語見出しに英語原語を併記します。

---

## 4. 主要技術用語の統一訳語表

| 英語 | 日本語訳 | 補足・使用方針 |
|---|---|---|
| agent | エージェント | |
| subagent | サブエージェント | |
| delegate | 委譲先（名詞）／委譲する（動詞） | |
| operator | オペレーター | 作業を依頼した人間（ユーザー） |
| playbook | プレイブック | 個別タイトルがパス解決に使われる箇所は英語維持 |
| skill | スキル | |
| leaf skill | リーフスキル | 個別の原則スキル（`principle-*`）等を指す |
| principle | 原則 | `Principles` セクションのタイトルは英語維持 |
| kickoff | キックオフ | サブエージェント起動時の最初の指示 |
| brief | ブリーフ | サブエージェントへ渡す作業指示書 |
| bar | 基準 | 達成基準・合格基準 |
| gate | ゲート | 検証関門 |
| slop / slop code | スロップ／スロップコード | AI が生成する低品質で冗長なコード・文章 |
| unslop | スロップ除去 | スキル名 `unslop` として言及する場合は原文維持 |
| AI tells | AI特有の言い回し | |
| review panel / panel | レビューパネル／パネル | |
| seat | 枠（シート） | パネル構成モデルの各担当枠 |
| reasoning budget | 推論バジェット | |
| fan-out | ファンアウト | 並列展開 |
| bakeoff | 比較対決（ベイクオフ） | 複数候補を競わせて比較する手法 |
| blast radius | 影響範囲 | 必要に応じて「影響範囲（ブラストラディウス）」 |
| stack / stacked PRs | スタック／スタックド PR | |
| land | マージする | PR やスタックの統合・着地 |
| green | グリーン | CI やテストがすべて通過した状態 |
| flake / flaky | フレーク（不安定な失敗） | |
| repro / reproduce | 再現（再現手順）／再現する | |
| root cause | 根本原因 | 文脈により動詞「根本原因を特定する」 |
| runtime evidence | 実行時の証拠（ランタイム証拠） | |
| instrumentation | 計装 | ログや計測コードの埋め込み |
| harness | ハーネス | 実行基盤・検証環境 |
| worktree | worktree | Git worktree は原語維持 |
| checkout | チェックアウト | |
| diff | 差分（diff） | コマンド文脈では `diff` |
| scope | スコープ | |
| invariant | 不変条件 | |
| idempotent | べき等 | |
| guard | ガード | 境界チェック・防御コード |
| wrapper | ラッパー | |
| mutable scope | 可変スコープ | |
| dead weight | 不要コード | |
| decision trail | 判断履歴 | |
| feature map | 機能マップ | |
| custom mode | カスタムモード | Cursor のカスタムモード機能 |
| always-applied rule | 常時適用ルール | Cursor の常時適用ルール（`.mdc`） |
| slug | スラッグ | モデル識別子文字列 |
| prompt | プロンプト | |
| transcript | トランスクリプト（会話履歴） | |
