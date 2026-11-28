---
name: show-me-your-work
description: "長時間または無人の作業に対してレビュー可能な判断履歴を保つ。1判断1行（what、why、evidence、result）の TSV ログを用いる。デフォルトではローカルに保持し、結果の信頼性のためにレビューアが履歴を必要とする場合のみコミットする。/show-me-your-work、自律実行やマルチフェーズ実行、人間が席を外した後にレビューする作業に使用する。"
disable-model-invocation: true
---

# Show me your work

正規のログを 1 つだけ保持する。

## フォーマット

1 判断につき 1 行の単一 TSV ファイルとする。各セルは 1 行に収める。証拠（evidence）は文章ではなく参照先（ポインタ）にする。

クリーンなログを開始するには `references/decision-log-template.tsv`（ヘッダー行）をコピーする。列の構成は以下のとおり。

- **ts.** ISO8601 タイムスタンプ。
- **phase.** フェーズまたはワークストリーム。
- **decision.** 何を選択または実施したかを 1 行で記す。
- **why.** 平易な言葉による理由。原則に基づいた判断であっても専門用語のタグとして書かず、平易に記す。
- **evidence.** それを証明するリンクまたはパス（コミット SHA、PR 番号、`file:line`、またはアーティファクト・トレース・スクリーンショットのパス）。段落文は不可。
- **result.** 結果または述語状態：`tests green`、`reverted`、`pixel-diff 0`、`INCONCLUSIVE`、`open`。

レビューアが一目で読めるよう平易な言葉で書いた例を示す。

```
ts	phase	decision	why	evidence	result
2026-05-24T09:02:00Z	frame	counted the work first, about 100 components and roughly 75 hours	wanted to know the size before starting a long run	commit 3a9f1c2	found 5 things to sort out before starting
2026-05-24T09:40:00Z	harness	took screenshots of the old version before changing anything	so we can compare old against new and catch any visual change	scripts/snapshot.sh, baseline/	saved 120 reference screenshots
2026-05-24T11:15:00Z	widget	moved the widget styles over without changing how it looks	keep the change small and the result identical	commit 7c21e0a, pixel-diff 0	looks identical, tests pass
2026-05-24T12:30:00Z	widget	threw out a helper's work because its screenshots were blank	checked the real files instead of trusting its summary	worktree reset	reverted, tightened the instructions for next time
```

## 行の記録方法

チームメイトに作業内容を伝えるように各エントリを書く。平易な言葉と具体的な行動を用い、AI 特有の言い回しや抽象的な専門用語は避ける（ログの文章にも **unslop** スキルを適用する）。

ヘルパー `scripts/log.sh <logfile> <phase> <decision> <why> <evidence> <result>` を使用する。このスクリプトは `ts` を付与し、初回使用時にヘッダーを書き込み、余分なタブや改行を除去し、`=`、`+`、`-`、`@` で始まるセルの先頭にシングルクォートを付加する。単なる `printf` で行を追記する方法でもよいが、生成テキストやユーザー入力由来のセルを扱う場合は同じバイト列に注意する。

すべての操作ではなく、判断ポイントとチェックポイントを記録する。選択した分岐、検証結果を伴う単位作業の完了、方針転換やリバートとその契機、表面化したブロッカー、修正したゲートなどを記録する。ループ実行では 1 反復につき 1 行とする。些細で自明なものは省く。

1 つの実行（run）とは 1 つのエージェント会話（以降のターンおよびその要約を含む）を指す。作業の引き継ぎ、代替エージェント、または新しいチャットは新しい実行を開始する。既存の行があるログに実行が追記する場合、その最初の行の phase は `start` とし、別の実行の `start` 行に続いて書き込む最初の行も同様にする。したがって、後のターンでログに戻った実行は、まずログの末尾数行を読み、別の実行がその間に書き込んでいないか確認する。`start` 行には、その前にあるこの実行が書いていない行の `ts` 範囲を記載し、evidence にはエージェント ID などこの実行を識別する情報を記載する。phase `start` は他の用途には使わない。

## 保存場所

デフォルトでは、ログは作業用アーティファクトでありコミットしない。作業ディレクトリの `decisions.tsv`、または複数の取り組みが並行する場合は `.audit/<task-slug>.tsv` に置き、git の管理外とする。

レビューアが結果を信頼するために履歴を必要とするほど大がかりな作業の場合のみコミットする。

## ルール

- 追記専用（Append-only）とする。誤った判断には、それを置き換える新しい行を追加する。履歴の編集や削除は決して行わない。
- その場限りの手作業による証拠よりも、コミット済みスクリプトが生成する証拠を優先する（**encode-lessons-in-structure** 原則スキル）。

## トランスクリプト（会話履歴）に対するログの監査

実行の終了時、作業を返す前に、ログが事実を述べているか確認する。アクティブなワークスペースの `agent-transcripts/` ディレクトリ配下にあるこの実行のトランスクリプト（会話履歴）を読む（パスはシステムプロンプトに記載されている）。`~/.cursor/projects/*/` 全体への glob 検索はしないこと。無関係なプライベートチャットを読んでしまう。この実行に属する行を実際の経緯と突き合わせる。該当する各区間は、この実行の `start` 行（またはこの実行がログを作成した場合は最初の行）から始まり、別の実行の次の `start` 行で終わる。

- すべての行が実際の判断または行動に対応しているか確認する。
- 各行の evidence が解決可能であり、その行が主張する内容を示しているか確認する。
- 作業を方向づけた分岐、方針転換、放棄されたアプローチが記録されていない場合は漏れである。追記する。

物語ではなくログを修正する。監査では、たとえ捏造された行であっても編集や削除は決して行わない。行が実際の判断も行動も記録していない場合、または主張や証拠が誤っている場合は、実際に起きたことと解決可能な参照先を記した置換用の行を追加する。この監査ではこの実行の区間外の行は確認しない。ただし、この実行自身の作業によって過去の行の誤りが判明した場合は、他の誤った判断と同様に置換用の行を追加する。

## 履歴のクロスモデルレビュー

作業を返す前に、作業を行ったモデルとは別ベンダーのモデルでサブエージェントを起動する。自己レビューでは代替にならない。サブエージェントは監査履歴と実行のトランスクリプト（会話履歴）を読み、ユーザーが注意を払うべき点を指摘する。作業のやり直しではなく、次善の策やリスクのある箇所を洗い出すスキャンである。各サブエージェントの推論レベルは、**poteto-mode** スキルの Subagents セクションに従って業務に適したものを選ぶ。

- 証拠が弱いか欠落している状態で記録された判断。
- スキップされた検証ステップ、またはトランスクリプト（会話履歴）に証拠がないまま完了と主張された検証ステップ。
- 後から振り返るとリスクが高い選択（時期尚早、スコープの肥大化、症状の上塗り）。
- ユーザーがざっと読み流すと見落としがちなギャップ。

履歴を生成した実行のすべての返答は、「Attention」セクションで締めくくる。独立した行にレビューアのモデル名を先頭に書き（`reviewed by <model>`）、続いて特定の行または時点を指す各指摘を列挙する。"No flags" は有効な値である。モデル名だけの記載は不可。

## 履歴のレビュー方法

上から順に読み、evidence の参照先をたどり、抜き打ち確認を行う。GitHub はコミットされた TSV をテーブルとして表示する。ターミナルでは `column -s$'\t' -t decisions.tsv` で表示できる。

## このスキルの組み合わせ方

他のスキルは独自の監査履歴形式を発明せず、このスキルへ誘導する。本スキルを名前で参照し、フォーマットの管理を委ねる。列定義を再記述しないこと。
