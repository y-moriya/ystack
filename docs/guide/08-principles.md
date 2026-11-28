# 原則名で誘導する

pstack には24個の原則が個別のスキルとして同梱されています。`/poteto-mode` は複数ステップからなるすべてのタスクの開始時にそれらのインデックスを読み込み、タスクで発火したものを適用し、回答の中で適用した各原則の名前と、それによって変わった判断を明記します。

原則をコマンドとして直接呼び出すわけではありません。名前を使って誘導するのです。各名前はエージェントがすでに読んでいる完全なルールを指しているため、たった1フレーズで、段落ひとつ分の指示よりも正確に作業を軌道修正できます。

## 実践での誘導例

エージェントが既存の3つのアダプターに新しいアダプターを継ぎ足そうとしているとします：

```text
subtract before you add を使って。使われていないアダプターを先に削除してから、残りを設計して。
```

ビルドが通ったことを理由に成功を主張してきたとします：

```text
prove it works を適用して。実際のインポートフローを実行して、書き込まれたレコードを見せて。
```

並列で走らせた2つの試行が同じブランチに書き込もうとしているとします：

```text
separate before serializing shared state でいこう。ロックは使わず、各試行に専用の worktree を与えて。
```

どのフレーズも的確に届くのは、その背後にあるルールが具体的だからです。それでもエージェントは、そのルールによってどの判断が変わったのかを回答で示さなければなりません。裏付けとなる判断を伴わない原則の引用は、適用せずに名前だけ挙げたことを意味します。

## 24の原則の概要

コア原則は、どれだけ作るべきか、そしていつ設計を見直すべきかを決めます：

- [Laziness Protocol](../../skills/principle-laziness-protocol/SKILL.md)：削除と、問題を解決する最小の変更を優先します。
- [Foundational Thinking](../../skills/principle-foundational-thinking/SKILL.md)：ロジックを書く前に中核となるデータ構造を選びます。
- [Redesign from First Principles](../../skills/principle-redesign-from-first-principles/SKILL.md)：新しい要件を、初日から前提として存在していたかのように組み込みます。
- [Attack the Premise](../../skills/principle-attack-the-premise/SKILL.md)：2回以上失敗した修正が共有していた前提を書き出し、次の修正に進む前にそれを直接テストします。
- [Subtract Before You Add](../../skills/principle-subtract-before-you-add/SKILL.md)：上に積み上げる前に不要コードを取り除きます。
- [Minimize Reader Load](../../skills/principle-minimize-reader-load/SKILL.md)：読み手が頭の中に保持しなければならないレイヤーや隠れた状態を減らします。
- [Outcome-Oriented Execution](../../skills/principle-outcome-oriented-execution/SKILL.md)：使い捨ての互換状態を温存せず、書き換えを目標設計へ収束させます。
- [Experience First](../../skills/principle-experience-first/SKILL.md)：実装の都合よりもユーザーの結果を優先します。
- [Exhaust the Design Space](../../skills/principle-exhaust-the-design-space/SKILL.md)：前例がないときは、競合する2〜3個のプロトタイプを作ります。
- [Build the Lever](../../skills/principle-build-the-lever/SKILL.md)：レビュアーが再実行できるよう、作業を実行または証明するスクリプトを作ります。エージェントが同じ作業を手作業で繰り返しているなら、欲しかったツールやスキルを自分で書かせてください。スクリプトで毎回同じようにこなせるステップはスクリプトに任せ、エージェントは判断に温存します。

アーキテクチャ原則は、状態・バリデーション・互換性をどこに置くかを決めます：

- [Model the Domain](../../skills/principle-model-the-domain/SKILL.md)：繰り返されるルールを、散在した条件分岐ではなく1つの構造にエンコードします。
- [Boundary Discipline](../../skills/principle-boundary-discipline/SKILL.md)：境界でバリデーションを行い、内部の型は信頼します。
- [Type System Discipline](../../skills/principle-type-system-discipline/SKILL.md)：不正な状態を表現不可能にします。
- [Make Operations Idempotent](../../skills/principle-make-operations-idempotent/SKILL.md)：リトライを同じ終了状態へ収束させます。
- [Migrate Callers Then Delete Legacy APIs](../../skills/principle-migrate-callers-then-delete-legacy-apis/SKILL.md)：移行と削除を1つの波で完了させます。
- [Separate Before Serializing Shared State](../../skills/principle-separate-before-serializing-shared-state/SKILL.md)：調整処理を加える前に、共有そのものを解消します。

検証原則は、何が証拠として認められるかを定義します：

- [Prove It Works](../../skills/principle-prove-it-works/SKILL.md)：代理指標ではなく、実際の成果物を検証します。
- [Fix Root Causes](../../skills/principle-fix-root-causes/SKILL.md)：コードを変える前に再現させ、原因まで遡ります。
- [Sequence Work into Verifiable Units](../../skills/principle-sequence-verifiable-units/SKILL.md)：次の単位に進む前に、小さな単位ごとにチェックで締めくくります。
- [Test Behavior, Not Implementation](../../skills/principle-test-behavior-not-implementation/SKILL.md)：コードの利用者が観測できる内容をアサートし、その振る舞いが壊れたときにテストが失敗し、内部実装の変更では壊れないようにします。
- [Explain the Number](../../skills/principle-explain-the-number/SKILL.md)：計測値を信頼したり報告したりする前に、数値を律速している要因を特定し、意図した処理以外を計測していないことを確認します。[`/benchmark-checklist`](../../skills/benchmark-checklist/SKILL.md) はこれを、実際の実行から答える7つの質問に落とし込んだものです。

委譲原則は、並列作業を破綻させないようにします：

- [Guard the Context Window](../../skills/principle-guard-the-context-window/SKILL.md)：大量の読み込みをサブエージェントへ逃がし、メインチャットには結果だけを保ちます。
- [Never Block on the Human](../../skills/principle-never-block-on-the-human/SKILL.md)：可逆な作業は止めずに進め、結果を提示します。

そしてメタ原則が1つあります：

- [Encode Lessons in Structure](../../skills/principle-encode-lessons-in-structure/SKILL.md)：2回繰り返した助言を、lint、チェック、またはスクリプトへと変えます。[`/correct`](../../skills/correct/SKILL.md) はこれをリポジトリ全体に適用します。詳しくは [自分仕様にする](./09-make-it-yours.md#fix-the-environment-with-correct) を参照してください。

この一覧を暗記する必要はありません。今は流し読みだけしておき、ここの名前があれば防げたはずの動きをエージェントがしているのに気づいたとき、また戻ってきてください。そうやって語彙が定着していきます。

次へ：[自分仕様にする](./09-make-it-yours.md)
