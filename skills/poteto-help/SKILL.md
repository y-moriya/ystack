---
name: poteto-help
description: pstack のセットアップ、/poteto-mode、およびタスクに適したスキル・プレイブック・原則の選定を案内する。質問を添えて /poteto-help を入力して使用する。
disable-model-invocation: true
---

# Poteto help

pstack に関するユーザーの質問に答え、そのまま送信できるプロンプトを渡し、回答の根拠となったファイルへのリンクを添える。ヘルプ質問に対して作業そのものを開始してはならない。ユーザーが尋ねているのはやり方であり、pstack の実行は実際にトークンを消費するため、プロンプトを送るかどうかはユーザーに任せる。

"use pstack to fix this bug" のように作業を依頼するメッセージはヘルプ質問ではない。[`poteto-mode`](../poteto-mode/SKILL.md) を読み、その下で作業を進め、カスタムモードにしておくと常時有効にできることを1度だけ伝える。

このファイルは質問を適切なスキルやガイドページへ対応付ける。詳細の正は各ファイルが持つ。引用する前に必ず遷移先ファイルを参照し、このマップと食い違う場合は遷移先ファイルを信頼する。ここにあるリンクはインストール済みプラグイン内を指しておりユーザーが開けない場合があるため、公開コピーの URL（`https://github.com/cursor/plugins/blob/main/pstack/` の後ろにパスを付けたもの）も併せて提示する。

## ニーズを特定する

メッセージと会話からニーズを推測する。「PR をレビューするスキルはどれか」のように状況が明示されている場合は、該当セクションへ直接進む。それでもニーズが不明確な場合は、以下の選択肢で多肢選択質問を1回だけ出し、ユーザーが選んだセクションだけ回答する。

- セットアップする
- `/poteto-mode` でタスクを始める
- 状況に合うスキルを選ぶ
- うまくいかなかった実行を修正する
- pstack を自分向けにカスタマイズする

回答に影響する状態を確認し、影響がある場合のみ言及する。

- `~/.cursor/rules/pstack-models.mdc` がない場合、このユーザーでは `/setup-pstack` が未実行であり、すべての役割でデフォルトモデルが使われる。
- プロジェクトに `verify-*` スキルや他のアプリハーネスがない場合、エージェントがアプリをスクリプトで操作する手段がない。変更の動作証明に関する質問であれば `/create-verification-skill` に言及する。
- プロジェクトに形式検証スキルがない場合、テストの到達範囲を超える性質は検証されていない。競合状態や不変条件などテストで捉えにくいケースに関する質問であれば `/create-formal-verification-skill` に言及する。存在する場合で、最後同期済みとして記録されたコミット以降に対象コードが変更されており、かつ質問がそのコードに触れているなら、`/maintain-formal-verification-skill` に言及する。

モデルルールが存在せず、かつそれが回答に関係する場合は、いま各役割のモデルと推論バジェットを選びたいか尋ねる。関係するのは、ユーザーが初めて利用する場合、質問がセットアップやコストに関する場合、またはどのモデルが動くかに依存する回答の場合である。1チャットにつき最大1回だけ尋ねる。ニーズも不明確な場合は両方の質問を同時に行う。選択肢は次の2つを提示する。

- 今すぐ行う：入力用の `/setup-pstack` を案内し、元の質問にも回答する。
- 後で行う：質問に回答し、`/setup-pstack` を実行するまで全役割でデフォルトモデルが使われる旨を1行添える。

## セットアップする

1. チャットで `/add-plugin pstack` を実行するか、サイドバーの Customize からインストールする。
2. [`/setup-pstack`](../setup-pstack/SKILL.md) を実行する。推論バジェットを尋ね、各役割にモデルを割り当ててルールファイルを書き出す。このルールは新しいチャットから適用される。その後、プロジェクトに未導入であれば検証スキルと形式検証スキルの生成をそれぞれ1回ずつ提案する。
3. `/poteto-mode`、ゴール、および合否判定できるチェックを添えて実際のタスクを始める。

インストールしただけではユーザーがスキルを呼び出すまで何も変わらない。ユーザーの言葉から自動で読み込まれるのは `/setup-pstack` のみである。詳細は [README](../../README.md) と [ガイドページ1](../../docs/guide/01-setup.md) を参照する。[`references/prompting.md`](references/prompting.md) に従い、最初のプロンプトを一緒に作成することを提案する。

コストが懸念される場合は、トークンがどこで消費されるかと節約方法を伝える。pstack はサブエージェントとレビューパネルで追加のトークンを消費する。`/setup-pstack` を再実行し、より小さいバジェットまたは安価なモデルを選ぶ。`auto` または `inherit-parent` を設定した役割はチャット側のモデルで動作するため、チャットを Auto や安価なモデルにしておけばトークンを節約できる。パネルリストを短くすれば、エントリ数に応じたサブエージェント実行数も減る。`/poteto-mode` は厳密さが求められる作業に絞って使う。

pstack は Cursor 向けに作られているが、`/plugin marketplace add cursor/plugins` の後に `/plugin install pstack@cursor-plugins` を実行することで Claude Code にもインストールできる。Claude Code では `/pstack:poteto-mode` のように各コマンドへ `pstack:` プレフィックスが付く。[Claude Code アダプター](../../docs/harness/claude-code.md) が Cursor 名をマッピングしており、Bugbot や Automations など Cursor 専用機能が必要なステップは1行の注記を残してスキップされる。

Agent Skills 形式を採用しているため他のツールでもスキル自体を読むことはできる。ただし `/poteto-mode`、`/how`、`/teach` などの主要ワークフロースキルは役割別モデルを指定した Cursor サブエージェントを起動し、カスタムモードや `/loop` も Cursor 固有機能であるため、他ツールでは動作しない部分がある。

## `/poteto-mode` でタスクを始める

`/poteto-mode` はタスクをプレイブックに対応付け、プレイブックの手順を todo リストへコピーし、手順の必要に応じて他のスキルを実行する。良いプロンプトにはゴールと完了判定方法を記載する。スキル名を並べる必要はない。手書きの順序指定はプレイブックが維持するステップを落としたり並べ替えたりしがちだからである。文言の作成を手伝う前に [`references/prompting.md`](references/prompting.md) を読む。具体例は [ガイドページ2](../../docs/guide/02-poteto-mode.md) にある。

`/poteto-mode` が有効のまま維持されるかどうかは起動方法によって決まる。

- `/poteto-mode` で Enter を押すと、その1メッセージだけにスキルが添付される。会話が進むと効果は薄れる。
- Mac の Option+Enter、Windows の Alt+Enter、またはスキル項目から Use as Mode を選ぶとカスタムモードになる。モードを終了するまで毎ターンコンテキストに留まり、日常の雑談ターンには干渉しない。
- Cursor のドキュメントでは Agents Window と CLI でカスタムモードが案内されている。それ以外の場所では新しいタスクごとに `/poteto-mode` で開始する。

この話題が出た場合は [Cursor のスキルドキュメント](https://cursor.com/docs/skills) へリンクする。会話の途中で "new task" と伝えると、モードが新しいプレイブックに切り替え直す。`/poteto-mode` はプレイブック手順から起動するサブエージェントにすでに `poteto-agent` を使っている。自分で起動するサブエージェントにも同じスタイルを使わせるには、`subagent_type: "poteto-agent"` を指定して起動する。

## スキルを選ぶ

基本の回答は `/poteto-mode` であり、手順の必要に応じて他のほとんどのスキルを内部から実行する。ユーザーがプレイブックの標準より多くまたは少なく特定の処理を行いたい場合にだけ、個別スキルを直接案内する。推奨する前にそのスキルを読み、プロンプト例を1つ提示する。

| ユーザーのやりたいこと | スキル |
|---|---|
| 非自明なあらゆるタスクを厳密に進める | [`/poteto-mode`](../poteto-mode/SKILL.md) |
| 着手前にエージェントがゴールと問題を理解したか確認する | [`/in-your-own-words`](../in-your-own-words/SKILL.md) |
| 送信前のプロンプトを量ではなく深さ方向で書き直す（一流の専門家が加える視点、素材と手法、外部チェックを含み、タスク自体は実行せずプロンプトのみ返す） | [`/sharpen`](../sharpen/SKILL.md) |
| 構築対象を表す専門用語（隣接分野から借用した語を含め、引用元の実在を確認済み）を学び、それを使って説明を書き直す | [`/reframe`](../reframe/SKILL.md) |
| 現在のコードの動作や、新しいコードの適切な配置場所を知る | [`/how`](../how/SKILL.md) |
| コードがこの形になっている理由や、数値の根拠を知る | [`/why`](../why/SKILL.md) |
| 変更やサブシステムを平易に解説してもらう | [`/teach`](../teach/SKILL.md) |
| 特定トピックに関する自身の直近の作業を振り返る | [`/recall`](../recall/SKILL.md) |
| このチャットで自分の最後のメッセージ以降に変わった内容を平易な言葉と小さな図解で把握し、返答だけで判断可能な自分の待ち項目をすべて列挙する | [`/ketchup`](../ketchup/SKILL.md) |
| `/ketchup` の内容をスライド形式の短い字幕付き動画で確認し、その下のテキストで判断待ち項目を受け取る | [`/ketchup-video`](../ketchup-video/SKILL.md) |
| 小さな差分（diff）が外部のどこを壊し得るか調べる | [`/blast-radius`](../blast-radius/SKILL.md) |
| 関数境界をまたぐコードを書く前に型とモジュール構造を固める | [`/architect`](../architect/SKILL.md) |
| 1つのブリーフに対する複数案を生成し、最良の案に統合する | [`/arena`](../arena/SKILL.md) |
| スライスごとの並列チェックやワーカー同士の競争をクラウドエージェントとして実行する | [`/swarm`](../swarm/SKILL.md) |
| 異なるモデルに差分（diff）をレビューさせ、破綻箇所を探させる | [`/interrogate`](../interrogate/SKILL.md) |
| 安価なローカルテストが存在するときにテストファーストでバグを修正する | [`/tdd`](../tdd/SKILL.md) |
| `.ts` または `.tsx` の作業に TypeScript 規約を適用する | [`/typescript-best-practices`](../typescript-best-practices/SKILL.md) |
| レビュー前に書いた本人以外のレビュアーを使ってコメントを削除する | [`/no-comments`](../no-comments/SKILL.md) |
| 文章から AI特有の言い回しを取り除く | [`/unslop`](../unslop/SKILL.md) |
| 基準に沿ってドキュメント、RFC、README、PR 説明文、またはコミットメッセージを書く | [`/technical-writing`](../technical-writing/SKILL.md) |
| 直前の返答を平易な言葉で聞き直す | [`/bro`](../bro/SKILL.md) |
| エージェントがアプリを操作して挙動を証明するスクリプト手段を与える | [`/create-verification-skill`](../create-verification-skill/SKILL.md) |
| 検証スキルとその機能マップをアプリの現状に合わせて修復する | [`/maintain-verification-skill`](../maintain-verification-skill/SKILL.md) |
| テストでは到達しにくい競合状態、不変条件、その他の性質を形式検証する | [`/create-formal-verification-skill`](../create-formal-verification-skill/SKILL.md) |
| 対象コードの変更後に形式検証を最新化し、失敗がドリフトかバグかを切り分ける | [`/maintain-formal-verification-skill`](../maintain-formal-verification-skill/SKILL.md) |
| TLA+ モデルや Lean 4 証明を、ルール違反や未証明箇所への最短経路付きの Mermaid チャートとして示す | [`/statechart`](../statechart/SKILL.md) |
| パフォーマンス数値を報告または意思決定に使う前に精査する | [`/benchmark-checklist`](../benchmark-checklist/SKILL.md) |
| 大規模・横断的な変更、または離席後にレビューする作業を実行する | [`/figure-it-out`](../figure-it-out/SKILL.md) |
| 実行中の判断ログを記録し、後でレビューできるようにする | [`/show-me-your-work`](../show-me-your-work/SKILL.md) |
| 各役割のモデルと推論バジェットを選択する | [`/setup-pstack`](../setup-pstack/SKILL.md) |
| 自身の作業習慣を個人用モードスキルへ変換する | [`/automate-me`](../automate-me/SKILL.md) |
| 完了したタスクから得た学びをスキル編集へ反映する | [`/reflect`](../reflect/SKILL.md) |
| このリポジトリでエージェントが同じ過ちを繰り返さないようにする | [`/correct`](../correct/SKILL.md) |
| エージェント向け文章（prose）を監査し、強制可能なルールをコードとチェックに置き換え、残りを盲検アブレーションで削減する | [`/no-prose`](../no-prose/SKILL.md) |
| Webhook 経由で Grok Bot を起動するボタンを備えたページを構築する | [`/make-bot-ui`](../make-bot-ui/SKILL.md) |
| pstack の使い方や案内を探す | `/poteto-help` |

隣接するスキルディレクトリがこの表に載っていない場合は、その frontmatter を読んで `description` に基づき案内する。`principle-*` ディレクトリは下の原則セクションで扱う。

迷いやすい組み合わせ：

- `/how` はコードが何をしているかを説明し、`/why` はその理由を説明する。`/teach` は一方または両方を実行して結果をわかりやすく説明する。
- `/arena` は全ワーカーに同じブリーフを渡して最良の部分を統合する。`/swarm` は作業をスライス分割または競争させて1つのレポートを返す。
- `/interrogate` は差分（diff）をレビューする。`/blast-radius` は差分（diff）の外側での破壊箇所を探し、変更が安全である唯一の根拠を証明する。
- `/recall` は最近のチャット横断でコンテキストを再構築する。`/ketchup` はこのチャット内のユーザー最終メッセージ以降のみを対象とする。特定の1チャットまたはブランチの再開には Session pickup プレイブックを使う。
- `/figure-it-out` は1つの厳密な実行手順を設計する。Autonomous run プレイブックは1つのタスクを終了条件まで駆動する。
- `/correct` はエージェントの繰り返すミスを起点に修正をコード化する。`/no-prose` は既存のドキュメント・ルール・スキルをトップダウンで監査し、盲検アブレーションに失敗する文章を削除する。

pstack に含まれないもの：

- `/deslop`、`control-cli`、`control-ui` は `cursor-team-kit` プラグインで提供される。
- `/loop` と `/create-skill` は Cursor 組み込み機能である。
- pstack には `/orchestrate` スキルはない。スラッシュメニューに表示される場合は別のプラグインが提供している。

## プレイブックと原則

プレイブックは `/poteto-mode` 内部の手順リストでありスキルではないため、スラッシュコマンドを持たない。`/poteto-mode` 内でタスクを説明すると自動で選ばれるほか、次のフレーズで直接指定もできる。

- "babysit this pr" または "check on pr 123" は Babysit を実行する。PR をマージ可能状態まで進めて停止し、ユーザーがマージや出荷を求めない限りマージしない。
- "land the stack" は Shipping を実行する。
- "take over this branch" は Session pickup を実行する。
- "pause safely" は Pause safely を実行する。
- "full autopilot on this queue" は Autopilot-full を実行する。"autopilot, don't merge" は Autopilot-stack を実行する。
- "run the eval playbook" は Eval を実行する。

`/poteto-mode` を使わずに "babysit this pr" のようなフレーズを打つと、代わりに Cursor 自身の同名スキルが起動することがある。すべてのプレイブック一覧は [`poteto-mode`](../poteto-mode/SKILL.md) の Playbooks セクションにある。PR の作成・監視・マージは [ガイドページ6](../../docs/guide/06-verify-and-ship.md) で扱っている。

pstack に専用の計画スキルはない。Cursor の Plan Mode と併用できる。複数フェーズやスタックド PR にまたがる作業では、`/poteto-mode` に計画を依頼すると [Multi-phase plan プレイブック](../poteto-mode/playbooks/multi-phase-plan.md) が動き、実装せず計画だけを作成する。設計上の疑問には Prototype プレイブックまたは `/architect` で先にコード上の決着をつける。

原則は `/poteto-mode` が読んで回答内で引用する1ルール単位のスキルである。ユーザーが直接起動することは稀であり、"apply prove it works. show me the real output." のように原則名で方針を指示する。`/principle-<name>` を入力すれば必要時に個別読み込みもできる。一覧は [ガイドページ8](../../docs/guide/08-principles.md) にある。

## うまくいかなかった実行を修正する

| 症状 | 対処法 |
|---|---|
| 数ターン後にモードが効かなくなった | Enter で開始したためである。カスタムモードとして開始するか、タスクごとに `/poteto-mode` で開始する。 |
| 質問が前回タスクの続きとして扱われた | "new task" と伝えるか、このターンはモード不要と明記する。 |
| 新しいモデル選択が反映されない | `/setup-pstack` のルールは新しいチャットから適用される。新規チャットを開く。 |
| 実行コストが想定より高い | 「セットアップする」のコスト段落を参照する。 |
| スキルが自動で読み込まれない | ユーザーの言葉から自動読み込みされるのは `/setup-pstack` だけである。他はユーザーが入力するか `/poteto-mode` が必要なときに実行するが、すべてのスキルを実行するわけではない。 |
| 並列エージェントが互いに上書きした | 各エージェントに専用の worktree を与えるか、マシンが分離されるクラウドエージェントとして実行する。 |
| 夜間の連続実行が動いたのに何も完了しなかった | `/loop` には期間ではなく合否判定できるチェックが必要である。[ガイドページ7](../../docs/guide/07-overnight.md) を参照する。 |
| ビルドがグリーンというだけで成功と報告された | 実際のコマンド、フロー、保存値、またはプロファイルを提示するよう求める。これが prove-it-works 原則である。 |

軌道が逸れた実行への1行の軌道修正フレーズは [`references/prompting.md`](references/prompting.md) にある。よくある落とし穴とコピーして使えるレシピは [ガイドページ10](../../docs/guide/10-recipes-and-pitfalls.md) を参照する。

## pstack を自分向けにカスタマイズする

- [`/automate-me`](../automate-me/SKILL.md) はユーザー自身の履歴から個人用モードスキルの下書きを作成し、`/poteto-mode` と併用できるようにする。
- セッション終了後の [`/reflect`](../reflect/SKILL.md) は、そこで得た教訓をユーザー承認のもとスキル編集へ反映する。
- `/poteto-mode write a skill for <workflow>` でスキル作成プレイブックを実行する。eval プレイブックはスキル変更をブラインド検証する。
- 誤動作するスキルは、問題が起きた機能開発 PR ではなく独立した PR で修正する。

それぞれの詳細は [ガイドページ9](../../docs/guide/09-make-it-yours.md) で解説している。

## 回答方針

結論を先頭に置く。必要に応じて [`references/recipes.md`](references/recipes.md) から適合するプロンプト例を最大1つコードブロックで適応して提示し、そのファイルへのリンクを添える。ユーザーが全体マップを求めた場合を除き、簡潔に保つ。
