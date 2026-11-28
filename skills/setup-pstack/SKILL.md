---
name: setup-pstack
description: "[ystack] ロールごとに pstack が使用するモデルと推論バジェットを設定する。利用可能なモデルを検出し、スキルのデフォルトを上書きする常時適用ルールを書き出す。/setup-pstack、\"configure pstack models\"、\"pstack budget\"、または pstack のモデル選択を変更する場合に使用する。"
---

# Setup pstack

pstack のロール別モデルを設定する常時適用ルール `~/.cursor/rules/pstack-models.mdc` を書き出す。

## 手順

### 1. 利用可能なモデルを検出する

このセッションで `Task` サブエージェントに渡せるモデルスラッグを列挙する。これが信頼できる情報源である。Cursor がユーザーの権限付きモデルを一覧表示するモデル API または CLI を提供している場合は、網羅性のためにそちらを優先する。何も検出できない場合は、アクセス可能なスラッグを貼り付けるようユーザーに求める。利用可能と確認していない実スラッグは決して書き込まない。エイリアス `inherit-parent` と `auto` は検出されたスラッグではなくても常に有効である。

### 2. 現在の状態を読み込む

デフォルトのロールとモデルの対応は、下記ステップ 5 に示すルール形式である。`~/.cursor/rules/pstack-models.mdc` がすでに存在する場合はそれを読み込み、`# budget` 行と各ロールの値を現在の選択として扱う。存在しない場合はこれらのデフォルトから開始する。ステップ 5 にないロール（`hardest tasks`、`architect runners`、`reflect tooling`、`why investigators` など）の行は廃止されたロールのため削除する。

以前のデフォルトでは別の Gemini モデル、その後 `gemini-4-neon-high` がパネル枠（シート）に設定されていた。そのため、任意のルールにおいてパネルロール（`arena runners`、`arena cross-judge pool`、`interrogate reviewers`）内の `gemini-4-neon-high` エントリ、または `gemini-4-neon-*` 以外の `gemini-4-*` エントリは旧デフォルトである。それぞれ `gemini-4-neon-xhigh` に置き換える。それ以外のレベルの Gemini 4 Neon エントリはユーザーの選択であり、そのまま残す。どのエントリを置き換えたかユーザーに伝える。

`# defaults: 3` 行がないルールは旧セットアップによるものである。そのセットアップでは全ロールに行を書き出していたため、一部の値はユーザーの選択ではなく旧デフォルトである。ステップ 3 の前に以下の値を置き換える。

- `arena cross-judge pool` リストがちょうど 1 つの `claude-fable-*` エントリ、1 つの `claude-opus-*` エントリ、1 つの `gemini-*` エントリで構成されている場合（順不同）、そのロールのステップ 5 のリストを採用する。Fable と Opus は同一ベンダーであるため、Fable エントリは Opus エントリが審査できる箇所しか審査できなかった。
- `# budget: unlimited` 行は `large` にする。`xhigh` を超えて実行するロールはないためである。
- `# defaults: 2` 行もない場合、`grok-*` に一致するものが旧スラッグである。`feature, refactoring`、`bug-fix`、`perf-issue`、`hillclimb`、または `swarm workers` にある旧スラッグは、そのロールのステップ 5 のデフォルトを採用する。パネルロール（`arena runners`、`arena cross-judge pool`、`interrogate reviewers`）において、ちょうど 1 つの `claude-opus-*` エントリと 1 つの旧スラッグ（順不同）からなるリストは、そのロールのステップ 5 のリストを採用する。その他のリストにある旧スラッグは、それぞれ `claude-opus-5-5-high-fast` に置き換える。

それ以外のすべての値（他のロールの旧スラッグや、すべての `inherit-parent` または `auto` の値を含む）はユーザーの選択であり、そのまま残す。どの値を置き換えたかユーザーに伝える。

### 3. バジェット、割り当て、確認

**(a) バジェットを尋ねる。** 自由記述よりも AskQuestion を優先する。以下の正確なラベルで 3 つの選択肢を提示し、ルールに記録がある場合は現在のバジェットを明記する。ルールがない場合は `large` がスキルのデフォルトに一致する旨を伝える。

- `large — xhigh reasoning`
- `medium — high reasoning`
- `small — medium reasoning`

**(b) 適用する。** スキルのデフォルトから作業用テーブルを構築し、再実行時はファミリー、リスト、またはエイリアス（`inherit-parent`、`auto`）で変更済みのロールを維持する。ファミリーは **arena** スキルの Phase A で定義されたものに従うため、Fable は独立したファミリーとなる。各ロールにはターゲット推論レベルがあり、デフォルトの推論レベルをバジェットに応じて移動させた値となる。`xhigh` > `high` > `medium` > `low` の段階で、`large` は維持、`medium` は 1 段階下げ、`small` は 2 段階下げる。`xhigh` を超えて実行するロールはなく、最下段にあるターゲットはそこにとどまる。ほとんどのデフォルトは `xhigh` であり、各バジェットラベルはその到達先を示す。パネルのエントリを含め、ロール内のすべての実スラッグの推論レベルトークンをそのロールのターゲットに設定する。推論レベルトークンは最後のトークン、または末尾の `fast` の直前のトークンである。結果が検出済みスラッグにない場合は、同じファミリーの検出済みスラッグのうちターゲット以下で最も高い推論レベルのものを使用し、それもない場合はそのロールを選択が必要としてマークする。`inherit-parent` と `auto` は変更しない。したがって、`medium` は `claude-opus-5-5-xhigh-fast` を `claude-opus-5-5-high-fast` に、`claude-opus-5-5-high-fast` を `claude-opus-5-5-medium-fast` に変え、`small` はそれらを `claude-opus-5-5-medium-fast` と `claude-opus-5-5-low-fast` に変える。Opus 5.5 は常に `-fast` スラッグで実行するため、すべての Opus 5.5 の値は `-fast` で終わる。Fable 5.2 と Gemini には fast スラッグがないため、決して書き込まない。Gemini 4 Neon のスラッグは `low` から `xhigh` までで、`max` や `fast` スラッグはないため、その枠（シート）は最上位スラッグの `gemini-4-neon-xhigh` で実行する。パネルロールの Gemini 4 Neon エントリは独自のターゲット（`xhigh` をバジェットで移動した値）をとるため、`large` は `gemini-4-neon-xhigh` を維持し、`medium` は `gemini-4-neon-high` を、`small` は `gemini-4-neon-medium` を書き込む。

**(c) ロールを表示して確認する。** 各ロールとそのモデルを表示し、検出済みセットにない実スラッグは選択が必要としてマークする。ステップ 2 で削除した各行も列挙する。そのまま受け入れるか特定のロールを変更するか尋ね、選択肢として `xhigh` 以下の検出済みモデルに加えて `inherit-parent` と `auto`（どちらも「このロールは親チャットのモデルで実行する」という意味であり、Auto ユーザーが Auto のまま使うための設定）を提示する。自由記述よりも AskQuestion を優先する。パネルロール（arena runners、interrogate reviewers）の値はリストであり、エイリアスのエントリを含めエントリごとに 1 つのサブエージェントが実行されるため、リスト長が実行数を決める。`arena cross-judge pool` もリストだが、Arena が実行する審査員は 1 つだけである。親と異なるベンダーの値だけをリスト順に試行するため、優先順に並べる。Fable とその他の Claude モデルは同一ベンダーである。`inherit-parent` や `auto` の値が審査を行うことはない。`swarm workers` は、比較やレースでアームごとに別モデルが割り当てられない限り、すべてのワーカーのデフォルトモデルとなる。

### 4. 検証する

書き込まれるすべての実スラッグは、検出済みセットに含まれ、かつ `xhigh` 以下でなければならない。`inherit-parent` と `auto` は常に通過する。選択された実スラッグが利用できない場合は停止して再度尋ねる。

### 5. ルールを書き出す

`~/.cursor/rules/pstack-models.mdc` を、`alwaysApply: true`、`# defaults: 3` 行、選択されたラベルとそのラベルが示す推論レベルを記した `# budget` 行、および poteto-mode と同じラベルを使ったロールごとの 1 行で書き出す。再実行がべき等になるようファイル全体を上書きする。形式は以下のとおり。

```
---
description: pstack per-role model choices (overrides skill defaults)
alwaysApply: true
---
# pstack model configuration. One line per role. Delete a line to fall back to the skill default.
# `inherit-parent` or `auto` as a value: the role runs on the parent chat model (omit Task `model` and spawn `generalPurpose`). Alias entries in a panel list still count toward its fan-out.
# defaults: 3
# budget: large (xhigh)
feature, refactoring: claude-opus-5-5-xhigh-fast
bug-fix: claude-opus-5-5-xhigh-fast
perf-issue: claude-opus-5-5-xhigh-fast
hillclimb: claude-opus-5-5-xhigh-fast
judgment and prose: claude-opus-5-5-xhigh-fast
arena runners: claude-fable-5-2-high, claude-opus-5-5-high-fast, gemini-4-neon-xhigh
arena cross-judge pool: claude-opus-5-5-high-fast, gemini-4-neon-xhigh
swarm workers: claude-opus-5-5-high-fast
interrogate reviewers: claude-fable-5-2-high, claude-opus-5-5-high-fast, gemini-4-neon-xhigh
```

### 6. 完了を伝える

ルールが書き出され、新しいセッションから適用されることをユーザーに伝える。このスキルを再実行するとルールが更新される。

### 7. 検証スキルを提案する（任意）

プロジェクトに実際のアプリを動かして証明する手段（`verify-*` スキルや既存のハーネス）があるか確認する。ない場合は一度だけ提案する：「エージェントがユーザーと同じようにアプリを操作して変更の動作を証明できるよう、プロジェクトローカルの検証スキルを作成しますか？ /create-verification-skill で生成できます。」 「はい」の場合は `/create-verification-skill` を起動する（ワークスペース、ユーザー、プラグインのいずれのインストール先からでも解決される）。「いいえ」の場合は無理に勧めず次に進む。

### 8. 形式検証スキルを提案する（任意）

プロジェクトに形式検証スキル（コードに対してモデル検査器や証明器などの検証ツールを実行するプロジェクトスキル）がすでにあるか確認する。ない場合は一度だけ提案する：「テストが到達するケースだけでなく、スコープ内のすべてのケースでコードの重要な性質が成り立つことをエージェントが証明できるよう、形式検証スキルを作成しますか？ /create-formal-verification-skill で生成できます。」 「はい」の場合は `/create-formal-verification-skill` を起動する（ワークスペース、ユーザー、プラグインのいずれのインストール先からでも解決される）。「いいえ」の場合は無理に勧めず次に進む。
