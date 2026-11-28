### Opening a PR

他のすべてのプレイブックの最後に呼び出される。

trunk から切った git worktree 上で作業し、無関係な作業を混ぜない。マージ可能な小さなコミットにリベースする。コミット前に、`cursor-team-kit` の `/deslop` を差分（diff）に対して実行する。

タイトル：`type(scope): subject` とし、変更の中心となるシンボルがある場合は実在するシンボル名を入れる。本文：1分で読める40行未満の要約とし、次の `##` 見出しをこの順序で並べる（中身が空のものは省略する）：`## Why`、`## What changed`、`## Scope`、`## Tradeoffs`（レビュアーが疑問に思う却下済み代替案のみ）、`## Blast Radius`、`## Verification`。

フォローアップはベースブランチでスタックする。PR は実行中の PR ツールに `draft: false` を指定してレビュー可能な状態（ready）で開く。PR ツールがない場合は、`--draft` なしで `gh pr create` を使うか、Origin CLI がリポジトリを解決できる場合は `origin pr create --status open` を使う。PR を開いても babysit は開始されない。
