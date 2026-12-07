# ystack (`pstack-ja`)

> [!NOTE]
> 本リポジトリは、[`cursor/plugins`](https://github.com/cursor/plugins) モノレポ内の [`pstack/`](https://github.com/cursor/plugins/tree/main/pstack) プラグインを `git subtree split` により履歴ごと抽出したフォークです。
> 原著作者は Lauren Tan（poteto）氏であり、ライセンスは [MIT License](./LICENSE)（Copyright (c) 2026 Lauren Tan）に従います。

## ブランチ構成と運用ルール（3層ブランチ）

本リポジトリは以下の3層ブランチ構成で運用します。デフォルトブランチは **`ja`** です。

| ブランチ | 役割 | ルール |
|---|---|---|
| `upstream` | 本家 `pstack/`（英語・未改変）のミラー専用 | **直接コミット禁止**。本家の更新取り込みのみに使用 |
| `ja` | `upstream` から分岐。日本語化専用（デフォルト） | 日本語訳およびフォーク版メタデータの管理 |
| `antigravity` | `ja` から分岐。Antigravity 最適化専用 | Antigravity 向けの調整・拡張を行う最終成果物 |

- 本家の更新取り込みは `upstream → ja → antigravity` の一方向で順番にマージします。詳しい手順は [docs/UPSTREAM_SYNC.md](./docs/UPSTREAM_SYNC.md) を参照してください。
- 本家リポジトリ（`cursor/plugins`）への直接 push・PR 作成は行いません。

## ライセンス

[LICENSE](./LICENSE)（MIT License, Copyright (c) 2026 Lauren Tan）を参照してください。

---

# pstack

私は [poteto](https://x.com/poteto) です。社長でも CEO でもありませんが、Meta、Netflix、Cursor で何百万行ものコードを扱ってきました。また React コアチームの一員として、React Compiler の開発・保守にも携わっています。

AI がスロップ（低品質で冗長なコード）を書きすぎるという感覚が広がっています。私も同感です。20人のスロップ量産チームのように出荷したいとは思いません。品質のないスループットは私の目指すゴールではありません。速く進みたいなら、まず深く潜ることです。

**pstack はそれに対する私の答えです。** これらは私が Cursor で毎日高品質なコードを出荷するために実際に使っているスキル集であり、Cursor を本物のエンジニアリングチームへと変えます。目標はコード行数（LOC）を最大化することではなく、むしろその逆です。pstack は、より少ないコードでより高い品質を実現する手助けをします。

**pstack は恐れのない並列化をもたらします。** 1つのエージェントを深く追い込み、検証可能な良いコードを書けると信頼できれば、自信を持って並列化できます。複数のエージェントを `poteto-mode` で立ち上げ、それぞれが厳格なエンジニアリング原則を適用してくれると信頼して任せられます。

**Cursor はあらゆるモデルの強みを引き出します。** フロンティアモデルにはそれぞれ強みと弱みがあります。pstack ではどのモデルでも使えます。実際、私のスキルの多くは各モデル独自の強みを活かすマルチモデルワークフローを採用しています。

フォークしてください。改善してください。自分仕様にしてください。PR も歓迎します！

## インストール

```bash
/add-plugin pstack
```

Claude Code の場合：

```bash
/plugin marketplace add cursor/plugins
/plugin install pstack@cursor-plugins
```

Claude Code はサードパーティマーケットプレイスの自動更新をオフにしているため、pstack はインストールしたバージョンのまま固定されます。自動更新を有効にするには、`/plugin` を実行して **marketplaces** タブを開き、`cursor-plugins` を選択して **enable auto-update** を選んでください。手動で1回更新するには `claude plugin update pstack@cursor-plugins` を実行します。

Claude Code ではプラグインのコマンド名とエージェント名にプレフィックスが付くため、`/poteto-mode` は `/pstack:poteto-mode` になります。その他の Cursor 固有の名称は [Claude Code アダプター](./docs/harness/claude-code.md) で対応付けられています。Claude Code で `/pstack:setup-pstack` を実行するとモデル選択が `~/.claude/rules/pstack-models.md` に書き込まれ、Bugbot や Automations のような Cursor 専用機能を必要とするステップは1行の注記とともにスキップされます。

Claude Code は、この README やガイドを含む生成済みの pstack のコピーをリポジトリルートの [`harness/pstack/`](https://github.com/cursor/plugins/tree/main/harness/pstack) からインストールします。pstack を変更した後は、リポジトリルートから `node scripts/generate-pstack-harness-trees.mjs` を実行して結果をコミットしてください。生成コピーが古いままでは CI が失敗します。

## はじめに

次の2ステップだけです：

1. [`/setup-pstack`](./skills/setup-pstack/SKILL.md) を実行し、推論バジェットと使用したいモデルを選びます。
2. 厳格さが求められる作業を行うときは、いつでも [`/poteto-mode`](./skills/poteto-mode/SKILL.md) を使います。

初めての方は、[pstack ガイド](./docs/guide/README.md) でセットアップやプロンプトの書き方から検証、夜間実行まで、最初の実タスクを一通り体験できます。迷ったり、どのスキルが適切かわからない場合は [`/poteto-help`](./skills/poteto-help/SKILL.md) に尋ねてください。

基本はこれだけです。他のスキルは状況に応じて使われるもので、`poteto-mode` スキルが必要に応じて呼び出してくれます。初期設定では、コード委譲先（feature、refactoring、bug fix、perf、hillclimb）、文章、判断はすべて Opus 5.5 の `xhigh` で実行され、どの役割も `xhigh` を超えません。レビューパネル外では、ユーザーが明示した場合か、同じブリーフで Opus 5.5 の実行が2回失敗した後にのみ Fable 5.2 が動きます。デフォルトのパネル構成は Fable 5.2 / Opus 5.5 / Gemini 4 Neon です。これらはすべて [`/setup-pstack`](./skills/setup-pstack/SKILL.md) で変更できます。

## 使い方

タスクの開始時に [`/poteto-mode`](./skills/poteto-mode/SKILL.md) を使います。リクエストを読み取り、プレイブック群から適切なものを選択し、各ステップの必要に応じて他のスキルを実行します。

タスクを入力する前に `/` メニューから `/poteto-mode` を選んでおくと、Cursor がメッセージにスキルを添付します。

### 基本は [`/poteto-mode`](./skills/poteto-mode/SKILL.md) を使うだけ

このスキルがメインのショートカットです。厳格なエンジニアリング作業をエージェントに任せたいときはいつでも使います。22個のプレイブックが付属しています：

```
/poteto-mode この PR にはアイドル時でも 750ms ごとにスクロールがずれる微妙なバグがある。まず再現し、修正して検証して。
```

```
/poteto-mode これから寝る。CI がフレークしてもこのスタックをマージして。朝までにすべて完了させたい。
```

<details>
<summary>全22個のプレイブック</summary>

| プレイブック | 用途 |
|---|---|
| [investigation](./skills/poteto-mode/playbooks/investigation.md) | 読み取り専用の調査。「X はどう動くか」「なぜ Y はこの設計か」「本当にそうか」に答えます。 |
| [bug fix](./skills/poteto-mode/playbooks/bug-fix.md) | 不具合を再現し、根本原因を特定し、実行時の証拠をもって修正します。 |
| [perf](./skills/poteto-mode/playbooks/perf-issue.md) | 実測された遅延を追跡し、ベースラインに対して改善します。 |
| [hillclimb](./skills/poteto-mode/playbooks/hillclimb.md) | ターゲットに対して1つの指標を継続的・科学的に改善します。前後比較の計測を伴う仮説ループを回し、採用された改善ごとに1コミットします。 |
| [runtime forensics](./skills/poteto-mode/playbooks/runtime-forensics.md) | 計装を通じてライブ症状（リーク、アイドル時 CPU スピン、グリッチ）を診断します。 |
| [trace forensics](./skills/poteto-mode/playbooks/trace-forensics.md) | キャプチャ済みのプロファイル成果物（cpuprofile、trace、spindump、ヒープスナップショット）を診断します。 |
| [feature](./skills/poteto-mode/playbooks/feature.md) | 名前付きのデータ構造を起点に、新機能や振る舞いの変更を構築します。 |
| [refactoring](./skills/poteto-mode/playbooks/refactoring.md) | 振る舞いを保持したまま、構造やデータ形状を変更します。 |
| [prototype](./skills/poteto-mode/playbooks/prototype.md) | 設計や振る舞いの判断を低コストで下すため、あるいは実測によって経験的な分岐を決着させるための使い捨てスケッチを作ります。 |
| [visual parity](./skills/poteto-mode/playbooks/visual-parity.md) | 2つの実装間でピクセル単位で一致する UI の等価性を達成します。 |
| [authoring a skill](./skills/poteto-mode/playbooks/authoring-a-skill.md) | `SKILL.md` を新規作成または編集します。 |
| [eval](./skills/poteto-mode/playbooks/eval.md) | スキルやプロンプトの変更がエージェントの振る舞いに与える影響をブラインドテストします。 |
| [babysit](./skills/poteto-mode/playbooks/babysit.md) | PR やスタックをマージ可能な状態まで進めます（コンフリクト解消、レビュースレッド対応、CI 修正）。 |
| [shipping](./skills/poteto-mode/playbooks/shipping.md) | グリーンのスタックを独立検証したうえで、連続して検証済みの列を下から順にマージします（デフォルトは GitHub 経由、利用可能なら origin 経由）。 |
| [autonomous run](./skills/poteto-mode/playbooks/autonomous-run.md) | 長時間タスクを途中で止めずに完了までやり切ります。 |
| [autopilot-full](./skills/poteto-mode/playbooks/autopilot-full.md) | PR ごとに1人のオーナーを置いて、独立した複数の PR をマージまで回します。swarm がコード準備完了の HEAD を検証し、以降のパッチ変更にも毎回再チェックを行います。 |
| [autopilot-stack](./skills/poteto-mode/playbooks/autopilot-stack.md) | マージを除いた `autopilot-full` です。オペレーターがレビューしてマージできるよう PR を構築・検証し、前提となる PR の上にのみスタックします。 |
| [session pickup](./skills/poteto-mode/playbooks/session-pickup.md) | 前のエージェントが仕掛かりにしていた作業を再開・引き継ぎます。 |
| [pause safely](./skills/poteto-mode/playbooks/pause-safely.md) | 後から再開できるように、仕掛かり中の作業をきれいに中断します。 |
| [multi-phase plan](./skills/poteto-mode/playbooks/multi-phase-plan.md) | 複数フェーズやスタックド PR にまたがる作業を扱います。 |
| [worktree cleanup](./skills/poteto-mode/playbooks/worktree-cleanup.md) | 安全チェック付きで、マージ済みや放棄された worktree と古い iOS シミュレータを整理し、ディスク容量を回復します。 |
| [opening a pr](./skills/poteto-mode/playbooks/opening-a-pr.md) | 整理された小さなコミット列から、Conventional Commits 形式のタイトルとブリーフィング形式の本文を備えたレビュー準備完了の PR を作成します。他のすべてのプレイブックの末尾で呼び出されます。 |

</details>



呼び出されると、`poteto-mode` は次の処理を行います：

1. タスクを[プレイブック](./skills/poteto-mode/playbooks/)に当てはめ、そのステップをそのまま最初の項目として並べた ToDo リストを作成します。
2. ステップの発火に応じて他のスキルへルーティングします。
3. 利用者とメンテナー向けに組み立てられた、スロップのない回答を出力します。

完全なルールとプレイブックは [`skills/poteto-mode/SKILL.md`](./skills/poteto-mode/SKILL.md) にあります。

ターンをまたいで [`/poteto-mode`](./skills/poteto-mode/SKILL.md) をオンのままにするには、`/` メニューから選んで Enter ではなく Option+Enter（Mac）または Alt+Enter（Windows）を押します。これにより、Cursor が Agents ウィンドウと CLI で提供する[カスタムモード](https://cursor.com/docs/skills#using-a-skill-as-a-custom-mode)として動作し、モードを終了するまで毎ターンコンテキストに保持されます。通常の Enter では1通のメッセージにだけ添付されます。

[`/poteto-mode`](./skills/poteto-mode/SKILL.md) は Cursor の `/loop` コマンドと非常に相性が良く、厳格さを犠牲にすることなく何時間でも作業させられます。

## スキル一覧

[`/poteto-mode`](./skills/poteto-mode/SKILL.md) は、ステップで必要になったときにこれらのほとんどを自動で実行します（`why`、`architect`、`arena`、`swarm`、`interrogate`、`unslop`、`no-comments`、`technical-writing`、`tdd`、および各原則スキル）。以下の表は、個別のスキルを直接呼び出したいときのためのものです：

```
/how 実行（runs）はどうやってキャンセルしている？キャンセル対象をすべて引くときに N+1 が起きていないか？
```

```
/interrogate この PR をレビューして。
```

<details>
<summary>全スキル一覧</summary>

| スキル | 使う場面 |
|---|---|
| [`/poteto-mode`](./skills/poteto-mode/SKILL.md) | 非自明なタスク全般に対するデフォルトのエントリーポイントです。 |
| [`/poteto-help`](./skills/poteto-help/SKILL.md) | pstack が初めてで、どのスキル・プレイブック・原則が合うかわからないとき。やりたいことを聞き出し、その部分に答えたうえで、入力すべきプロンプトを返します。`/poteto-help` と入力したときのみ動作します。 |
| [`/in-your-own-words`](./skills/in-your-own-words/SKILL.md) | 着手前に、エージェントへあなたのゴールと課題を自分の言葉で言い換えて確認させたいとき。`/in-your-own-words` と入力したときのみ動作します。 |
| [`/sharpen`](./skills/sharpen/SKILL.md) | 送信前にプロンプトを（長くではなく）深くしたいとき。トッププロなら頼まれなくてもやること、出発点にする一次情報、手法とツール、結果が正しいかを確かめる外部チェックを引き出します。実験で決着できる選択はプロトタイプを要求し、プロダクトや好みの選択はあなたに残す形で書き直したプロンプトを返します（タスク自体は実行しません）。`/sharpen` と入力したときのみ動作します。 |
| [`/reframe`](./skills/reframe/SKILL.md) | 作っているものに名前を付けられず、エージェントへ明確に依頼できないとき。手元のファイルとあなた自身の言葉から出発し、複数の問題解釈が成り立つ場合は2〜3個の候補を見分けるサインとともに挙げて最有力候補を選びます。続いて構築内容に最も影響する順に8〜12個の専門用語を提示し、それぞれをあなたの説明の該当箇所と実在プロジェクト（リンク確認済み）に紐付けます。さらに同じ問題を別名で解いた2〜3個の隣接分野から用語を借り、各アナロジーが破綻する境界を示したうえで、新しい語彙で説明を書き直します。`/reframe` と入力したときのみ動作します。 |
| [`/how`](./skills/how/SKILL.md) | サブシステムがどう動いているかの解説（ウォークスルー）が欲しいとき。 |
| [`/why`](./skills/why/SKILL.md) | なぜこのような作りになっているのか知りたいとき。コードではなく記録（それを導入したコミットや PR の議論、その後の各変更、記録が薄い場合は他の情報源）から答えます。著者が書いた内容を引用し、自身の推論を区別し、記録で答えられない点も明記します。 |
| [`/recall`](./skills/recall/SKILL.md) | 作業の開始や再開時に、自分のチャット履歴と共有記録から最近のコンテキストを再構築し、簡潔な現状ブリーフとして受け取りたいとき。 |
| [`/ketchup`](./skills/ketchup/SKILL.md) | 前回の自分のメッセージ以降にこのチャットで変わったことを、平易な言葉と小さな図解で把握したいとき。あなたの判断待ちの項目をすべて挙げ、その返信だけで決められる形にします（返信が長くなる場合でも省略しません）。 |
| [`/ketchup-video`](./skills/ketchup-video/SKILL.md) | `/ketchup` のキャッチアップを字幕付きスライド動画で受け取り、判断待ち事項をその下のテキストにまとめたいとき。 |
| [`/blast-radius`](./skills/blast-radius/SKILL.md) | 小さそうに見える変更が他に何を壊し得るか知りたいとき。「安全である理由となる1つの事実」を、主張ではなく実コードを実行して証明します。 |
| [`/architect`](./skills/architect/SKILL.md) | 関数境界をまたぐコードを書く前に、呼び出し側の使い方・型・モジュール形状を先に固めたいとき。 |
| [`/arena`](./skills/arena/SKILL.md) | 同じ課題に対して N 個の並列試行を行い、それぞれの最も優れた部分を取り込みたいとき。 |
| [`/swarm`](./skills/swarm/SKILL.md) | 異なるスライスやレース条件ごとに N 人の並列ワーカーを走らせ、1つの統合レポートを得たいとき。 |
| [`/interrogate`](./skills/interrogate/SKILL.md) | 差分（diff）に対して複数の異なるモデルに破壊テストを仕掛けさせ、実行で証明された指摘だけを残したいとき。 |
| [`/automate-me`](./skills/automate-me/SKILL.md) | あなた自身の実際の働き方から、自分専用の `-mode` スキルの下書きを作りたいとき。 |
| [`/make-bot-ui`](./skills/make-bot-ui/SKILL.md) | Webhook 経由で Grok Bot を起動するボタンを備えたページやダッシュボード（sender-key の受け渡しや Tailscale を含む）を作りたいとき。 |
| [`/setup-pstack`](./skills/setup-pstack/SKILL.md) | pstack が役割ごとに使うモデルを選びたいとき。利用可能なモデルを検出し、設定ルールを書き込みます。 |
| [`/reflect`](./skills/reflect/SKILL.md) | 長いタスクが完了した後、得られたレシピをスキル編集として定着させたいとき。 |
| [`/correct`](./skills/correct/SKILL.md) | 同じミスを何度もエージェントに指摘しているとき。履歴からミス分類を掘り起こし、効く中で最も上位の層（アーキテクチャ → 型・lint・CI → テスト → 最後にドキュメント）で修正し、各ルールとそれを強制する仕組みの対応表を維持します。 |
| [`/no-prose`](./skills/no-prose/SKILL.md) | エージェント向け Markdown の肥大化を削減したいとき。ドキュメント・ルール・スキルを棚卸しし、強制可能な主張をコード・型・lint・テストに置き換え、不要な文章を削除したうえで、残ったテキストのうち盲検アブレーション（blinded ablation）に通らないものを削除します。 |
| [`/teach`](./skills/teach/SKILL.md) | 変更やサブシステムの単なる要約ではなく、本当に理解したいとき。`how` と `why` を実行し、図解を段階的に積み上げたわかりやすい1つの解説へまとめます。 |
| [`/tdd`](./skills/tdd/SKILL.md) | バグ修正時、ローカルで安価にテストを回せる経路があるとき。失敗するテストを先に書き、その後で修正します。 |
| [`/benchmark-checklist`](./skills/benchmark-checklist/SKILL.md) | ベンチマークを実行した、または高速化・性能劣化を計測したとき。報告や判断材料にする前に、その数値（律速要因、チューニング、誤差、反復実行、E2E との関連性）を精査します。 |
| [`/no-comments`](./skills/no-comments/SKILL.md) | レビュー前にコメントを整理したいとき。Comment Sicko を起動し、妥当な指摘を修正し、主張された制約には構造上の強制手段を提案します。 |
| [`/typescript-best-practices`](./skills/typescript-best-practices/SKILL.md) | TypeScript を読む・編集するとき。`type-system-discipline` 原則を具体的な構文へ落とし込みます。 |
| [`/figure-it-out`](./skills/figure-it-out/SKILL.md) | 同梱プレイブックのどれも当てはまらないとき。そのタスク向けの厳格で監査可能なプレイブックを設計します。 |
| [`/show-me-your-work`](./skills/show-me-your-work/SKILL.md) | レビュー可能な判断履歴を残したいとき。コミット可能な TSV ファイルに判断を記録します。 |
| [`/create-verification-skill`](./skills/create-verification-skill/SKILL.md) | プロジェクトにアプリの振る舞いを証明するスクリプト手段がないとき。あらゆる言語・プラットフォーム向けに、機能マップを備えたプロジェクト固有の検証スキルを生成します。 |
| [`/maintain-verification-skill`](./skills/maintain-verification-skill/SKILL.md) | 検証スキルの機能マップがアプリの実態からずれてきたとき。ソース読み込み波＋ライブ検証1パスを行い、証明済みの修正を最大1本の PR にまとめます。 |
| [`/create-formal-verification-skill`](./skills/create-formal-verification-skill/SKILL.md) | 競合状態、リトライ、ステートマシン、パーサー、unsafe コードを壊すケースに通常のテストが届かないとき。適切なツールで1つの性質を検証し、変更のたびに再チェックするプロジェクト固有スキルを生成します。 |
| [`/maintain-formal-verification-skill`](./skills/maintain-formal-verification-skill/SKILL.md) | 前回チェック以降に形式検証の対象コードが変更されたとき。コードに合わせてモデル・ハーネス・性質を更新し再実行して、失敗が検証側のズレかコードのバグかを切り分けます。 |
| [`/statechart`](./skills/statechart/SKILL.md) | 振る舞いや証明のオーナーが仕様書ではなく視覚的に確認する必要があるとき。TLA+ モデルや Lean 4 証明を検証し、Mermaid として描き、ルール違反や未証明箇所を印付けし、それぞれへの最短経路を示します。 |
| [`/unslop`](./skills/unslop/SKILL.md) | 文章をクリーンアップしたいとき。AI特有の言い回しを取り除きます。 |
| [`/bro`](./skills/bro/SKILL.md) | 直前のメッセージを専門用語なしの平易な人間の言葉で言い直してほしいとき。 |
| [`/technical-writing`](./skills/technical-writing/SKILL.md) | ドキュメント、RFC、README、PR 説明文、コミットメッセージ向けの多層ドキュメント標準（Diátaxis + Google developer style + STE + Global English）です。 |

</details>



### 使用例

ほとんどの場合、私はタスクの最初に [`/poteto-mode`](./skills/poteto-mode/SKILL.md) と入力してプレイブックへ振り分けさせ、他のスキルはステップに応じて自動で発火させます。いくつかは直接呼び出すこともあります。


<details>
<summary>使用例一覧</summary>

```
bug fix:           /poteto-mode この PR にはアイドル時でも 750ms ごとにスクロールがずれる微妙なバグがある。まず再現し、修正して検証して。
perf:              /poteto-mode 仮想化しているのに大きなリストの読み込みに1〜2秒かかる。CPU トレースを取って原因を教えて。
feature:           /poteto-mode フィーチャーフラグ配下に小さな機能を作って。本当に動くか検証して。
prototype:         /poteto-mode 比較できるように Markdown レンダラのプロトタイプを2つ作って。それぞれにエージェントを割り当てて。
multi-phase:       /poteto-mode これらのスキルをプラグインとしてオープンソース化して。社内情報が一切漏れないようにし、一時ディレクトリで作業し、まず依存関係グラフを見せて。
overnight run:     /poteto-mode これから寝る。CI がフレークしてもこのスタックをマージして。朝までにすべて完了させたい。
babysit:           /poteto-mode PR 123 の状況を確認して。未対応の項目はある？
visual parity:     /poteto-mode このフラグがオンのとき行間が広すぎる。2枚目の画像が正しい状態。再現し、一致するまで修正して。
figure it out:     /poteto-mode 少し席を外す。同期ストアのすべての呼び出し元を新しい非同期ストアへ、振る舞いを完全に保ったまま移行して。戻ったときに正しく完了したと信頼できる形で進めて。
how:               /how 実行（runs）はどうやってキャンセルしている？キャンセル対象をすべて引くときに N+1 が起きていないか？
why:               /why このフィーチャーフラグはまだオンになっていないの？
architect:         誤検知のない高シグナルな計装を設計して。まずこれを /architect して。
arena:             /arena 私のプロンプトをそのまま arena にかけて。提案同士を比較したい。
swarm:             /swarm packages/ 配下の全パッケージをそれぞれの check.sh に対してチェックして。1パッケージ1ワーカーで、1つのレポートにまとめて。
interrogate:       /interrogate この PR をレビューして。
tdd:               /tdd で実装して
unslop:            新しい変更箇所の文章を unslop して引き締めてもらえる？
reflect:           /reflect 今の作業は時間がかかりすぎた。次回同じことを繰り返さないよう、学んだことを記録して。
correct:           /correct
no-prose:          /no-prose
show-me-your-work: /show-me-your-work 後からレビューできるよう判断履歴を残して。
automate-me:       /automate-me
help:              /poteto-help このブランチをレビューするにはどのスキルを使うべき？
```

</details>

## `poteto-agent` と Comment Sicko サブエージェント

[`/poteto-mode`](./skills/poteto-mode/SKILL.md) はコマンドを受け取ったチャット内で実行されます。そのチャットがプレイブック、ToDo リスト、およびすべてのサブエージェント起動を管理します。

pstack は、実行中に起動される委譲先用のラッパーとして [`subagent_type: "poteto-agent"`](./agents/poteto-agent.md) も同梱しています。これは作業前にインラインの原則インデックスを含む `poteto-mode` 全文を読み込みます。代わりに `generalPurpose` を使うとこの読み込みが飛ばされ、挙動がぶれます。プレイブック自体を実行するために `poteto-agent` を起動してはいけません。

[`/poteto-mode`](./skills/poteto-mode/SKILL.md) と [`subagent_type: "poteto-agent"`](./agents/poteto-agent.md) は同じラッパーを経由します。

pstack はさらに、読み取り専用のコメントレビュアーである [Comment Sicko](./agents/comment-sicko.md) を `subagent_type: "comment-sicko"` として同梱しています。通常は直接ではなく [`/no-comments`](./skills/no-comments/SKILL.md) 経由で呼び出します。

## 原則（Principles）

1原則1ファイルの24個の短いスキルです。`poteto-mode` はこれらをインラインで索引付けしており、タスク開始時にそのインデックスを読み込みます。独立したファイルとして存在するのは、他のスキルが名前で原則を参照できるようにするためと、インデックスから各原則の完全なルールへリンクできるようにするためです。

<details>
<summary>全24個の原則</summary>

| 原則 | グループ | ルール |
|---|---|---|
| [laziness-protocol](./skills/principle-laziness-protocol/SKILL.md) | core | 削除と、問題を解決する最小の変更を優先する。 |
| [foundational-thinking](./skills/principle-foundational-thinking/SKILL.md) | core | ロジックを書く前に適用する：中核となる型とデータ構造の選定、足場（scaffold）と機能実装の順序付け、並行アクター間で共有するものの検討。データ構造を正しく決めれば、下流のコードは自明になる。 |
| [redesign-from-first-principles](./skills/principle-redesign-from-first-principles/SKILL.md) | core | 新要件を後から継ぎ足すのではなく、初日から基本前提であったかのように再設計する。 |
| [attack-the-premise](./skills/principle-attack-the-premise/SKILL.md) | core | 1つの前提を共有する2つ以上の修正が同じゲートで失敗したときに適用する。その前提を書き出して直接テストしてから、それを前提とする次の修正を書く。 |
| [subtract-before-you-add](./skills/principle-subtract-before-you-add/SKILL.md) | core | 不要コード、冗長なバリデータ、スタブ参照を先に取り除いてから、より単純な土台の上に構築する。 |
| [minimize-reader-load](./skills/principle-minimize-reader-load/SKILL.md) | core | 疑問から答えまでのレイヤー数と読み手の頭の中の隠れた状態を数える。呼び出し元が1つのラッパーを畳み込み、可変スコープを縮小する。 |
| [outcome-oriented-execution](./skills/principle-outcome-oriented-execution/SKILL.md) | core | 明示的なフェーズ境界を持つ計画的な書き換えや移行で適用する。目標アーキテクチャへ収束させ、使い捨ての互換コードで中途半端な中間状態を温存しない。 |
| [experience-first](./skills/principle-experience-first/SKILL.md) | core | 実装の都合よりもユーザーの喜びを優先する。荒削りな多くの機能より、洗練された少数の機能を出荷する。 |
| [exhaust-the-design-space](./skills/principle-exhaust-the-design-space/SKILL.md) | core | 確定前に競合するプロトタイプを2〜3個作り、並べて比較する。 |
| [build-the-lever](./skills/principle-build-the-lever/SKILL.md) | core | バルク作業だけでなく非自明な作業全般（編集、移行、分析、チェック）に適用する。手作業ではなく、それを実行または証明するツール（codemod、スクリプト、ジェネレーター、サブエージェントが従うスキル）を作る。そのツールがレビュアーの再実行可能な成果物になる。 |
| [model-the-domain](./skills/principle-model-the-domain/SKILL.md) | architecture | 散在した条件分岐の代わりに、ドメインを構造へエンコードする。 |
| [boundary-discipline](./skills/principle-boundary-discipline/SKILL.md) | architecture | システム境界（CLI、設定、ネットワーク、外部 API）にガードを集約し、内部型を信頼してビジネスロジックを純粋関数に保つ。 |
| [type-system-discipline](./skills/principle-type-system-discipline/SKILL.md) | architecture | 不正な状態を表現不可能にし、意味的プリミティブにブランド型を与え、境界で外部データをパースし、バリアントを網羅し、権威あるスキーマから導出する。 |
| [make-operations-idempotent](./skills/principle-make-operations-idempotent/SKILL.md) | architecture | 途中までの先行実行にかかわらず、同一の終了状態へ収束させる。 |
| [migrate-callers-then-delete-legacy-apis](./skills/principle-migrate-callers-then-delete-legacy-apis/SKILL.md) | architecture | 互換レイヤーを残さず、呼び出し元の移行と旧 API の削除を同一の波で行う。 |
| [separate-before-serializing-shared-state](./skills/principle-separate-before-serializing-shared-state/SKILL.md) | architecture | まず共有そのものを解消する。単一の共有ライターが真の不変条件である場合にのみ構造的に直列化する。 |
| [prove-it-works](./skills/principle-prove-it-works/SKILL.md) | verification | タスク完了後、完了を宣言する前に適用する。代理指標や自己申告、「コンパイルできた」ではなく、実際の成果物に対して検証する（機能を動かし、実測値を読み、差分を確認する）。 |
| [fix-root-causes](./skills/principle-fix-root-causes/SKILL.md) | verification | 各症状をシステムが最初に誤動作した箇所まで遡り、そこで修正する。ガードが修正になるのは、扱う状態が正当なものである場合だけである。 |
| [sequence-verifiable-units](./skills/principle-sequence-verifiable-units/SKILL.md) | verification | 複数ステップの作業（一括置換、移行、同種編集の連続）およびコミットや PR の積み上げ方に適用する。各々が検証可能な状態で終わる小さな単位へ分割し、次へ進む前に確認し、その順序自体がレビュアーに対して正しさを証明するように届ける。 |
| [test-behavior-not-implementation](./skills/principle-test-behavior-not-implementation/SKILL.md) | verification | テストを書く、変更する、または残すときに適用する。コードの利用者が観測できる内容をアサートし、その振る舞いが壊れたときに失敗し、内部実装だけの変更では通り続けるようにする。 |
| [explain-the-number](./skills/principle-explain-the-number/SKILL.md) | verification | 計測した数値（高速化、性能劣化、スループット、レイテンシ、eval 結果）を信頼・報告・判断材料にする前に適用する。何が律速しているかを突き止め、意図した処理以外の何かを計測していないことを確かめる。 |
| [guard-the-context-window](./skills/principle-guard-the-context-window/SKILL.md) | delegation | 大量処理はサブエージェントへ逃がし、メインスレッドには生のペイロードではなく要約だけを残す。 |
| [never-block-on-the-human](./skills/principle-never-block-on-the-human/SKILL.md) | delegation | 先に進めて結果を提示し、必要なら後から人間が軌道修正できるようにする。確認を取るのは不可逆な操作だけに留める。 |
| [encode-lessons-in-structure](./skills/principle-encode-lessons-in-structure/SKILL.md) | meta | 文章を増やすのではなく、lint、メタデータフラグ、ランタイムチェック、スクリプトとしてルールを構造に埋め込む。 |

</details>

## 同梱されていない機能

`poteto-mode` が参照しているものの、このプラグインには同梱されていないものがいくつかあります：

- `/deslop` と `deslop` スキルは `cursor-team-kit` プラグインに収録されています。
- `control-cli`（CLI および TUI 向け）と `control-ui`（ブラウザ、Electron、Web 向け）も `cursor-team-kit` に収録されています。
- `/create-skill` は Cursor の組み込み機能です。Cursor には PR を監視する組み込みの `/autopilot` も用意されています。`poteto-mode` の中では、PR ステータスに関する依頼は代わりに [babysit プレイブック](./skills/poteto-mode/playbooks/babysit.md) へ送られます。

フルセットを使いたい場合は、pstack と合わせて `cursor-team-kit` をインストールしてください。

## なぜ計画作成スキルがないのか？

Cursor にはすでに pstack と相性抜群の優れた Plan モードがあるからです。ただ、私個人としては計画作りをあまり信じていません。最良の仕様書はコードです。どうしても計画を作りたい場合は [`/poteto-mode`](./skills/poteto-mode/SKILL.md) でカバーしていますが、デフォルトではありません。

## 自分向けにカスタマイズする

`poteto-mode` は私のスタイルです。まったく同じものがほしいとは限らないでしょう。

[`/automate-me`](./skills/automate-me/SKILL.md) と入力してみてください。最近のトランスクリプト（会話履歴）を分析し、あなたの実際の働き方から `<your-name>-mode` スキルの下書きを作成し、裏側で pstack を通してルーティングします。pstack を土台として残しつつ、`poteto-mode` と並んで動く自分専用のルーティングスキルが手に入ります。

モデル設定もカスタマイズ可能です。[`/setup-pstack`](./skills/setup-pstack/SKILL.md) と入力すると、アクセス可能なモデルを検出し、各役割（コード、判断、レビューパネル）をモデルに割り当てる小さな常時適用ルールを書き込みます。すべてのスキルはこのルールを読み込み、未設定の役割については妥当なデフォルトへフォールバックするため、変えたい箇所だけを上書きできます。

デフォルト値が変更された場合、変更前に書かれたルールは `/setup-pstack` を再実行するまで古いデフォルトを固定したままになります。再実行すると、認識された古いデフォルトは置き換えられ、デフォルトと異なるモデルが設定されている他の役割は維持されます。認識されない固定指定を解除したい場合は、先にその役割の行またはファイル自体を削除してください。

## オートメーション（Automations）

pstack には休止状態の [benny オートメーションパック](./automations/benny/) も同梱されています。benny は Slack の不具合報告をトリアージし、実 UI の証拠を伴って確定したバグを再現・修正します。これらのファイルはスラッシュスキルとしては登録されません。

セットアップするには、Cursor に [`FOR_AGENTS.md`](./automations/benny/FOR_AGENTS.md) を参照させてください。セットアップ処理によりパックが対象リポジトリの `.cursor/automations/benny/` にコピーされ、共有スキルのためにそこで pstack が有効化され、ユーザー設定はコピーされたパックの外側に保持されます。benny は Cursor Automations 上で動作するため、Cursor 専用です。

## ライセンス

MIT
