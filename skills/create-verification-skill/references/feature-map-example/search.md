# Search notes

Search により、ユーザーはタイトルまたは本文テキストでノートを検索し、一致したノートを閲覧し、一致なしと検索利用不可を区別できる。

## Sub-features

- `search-open` はサポートされた各ブラウザ入り口から検索を開く。
- `search-match` はノートデータを変更せずタイトルおよび本文の一致を返す。
- `search-open-result` は検索結果をノートエディタで開く。
- `search-empty` は一致がないクエリに対して完全な空状態を表示する。
- `search-clear` はクエリを削除して最近のノート表示を復元する。
- `search-cli` は端末から同じ一致ノートを返す。

## How to get to it (user POV)

- ブラウザのツールバーで `Search` ボタンを選択する。
- 編集可能フィールド外にフォーカスがある状態でブラウザ上で `/` を押す。
- 端末で `notes search <query>` を実行する。

## Driving it with control-notes

Preconditions:

- Notes が `http://127.0.0.1:4173` で正常稼働している。
- 使い捨てデータディレクトリに本文 `Draft budget` を持つ `Quarterly plan` が含まれる。
- `control-notes doctor` が期待する URL とデータディレクトリを報告する。

- **Toolbar entry.** `Search` ボタンを選択する。`control-notes browser click --role button --name "Search"` を実行する。`Search notes` という名前のダイアログが現れ、その検索ボックスにフォーカスが当たる。
- **Keyboard entry.** ダイアログを閉じ、ページにフォーカスを当てて `/` を押す。`control-notes browser press --key "/"` を実行する。同じダイアログが現れ、ページにスラッシュは入力されない。
- **Title match.** `quarterly` と入力する。`control-notes browser fill --role searchbox --name "Search notes" --value "quarterly"` を実行する。`Search results` 一覧に `Quarterly plan` が含まれ、`Grocery list` は含まれない。
- **Body match.** クエリを `budget` に置き換える。`control-notes browser fill --role searchbox --name "Search notes" --value "budget"` を実行する。結果 `Quarterly plan` が本文一致の抜粋とともに表示され続ける。
- **Open result.** `Quarterly plan` を選択する。`control-notes browser click --role link --name "Quarterly plan"` を実行する。ダイアログが閉じ、エディタ見出しが `Quarterly plan` になる。
- **Empty state.** 検索を開き直し、`volcano` と入力する。`control-notes browser fill --role searchbox --name "Search notes" --value "volcano"` を実行する。検索完了後、`No matching notes` という名前のステータスが現れる。
- **Clear query.** `Clear search` を選択する。`control-notes browser click --role button --name "Clear search"` を実行する。検索ボックスが空になり、結果一覧の代わりに `Recent notes` 領域が表示される。
- **CLI match.** 端末から検索する。`control-notes cli -- notes search "quarterly" --format json` を実行する。終了コード `0` と stdout にタイトルが `Quarterly plan` のオブジェクトが1件含まれる。
- **CLI miss.** 存在しない値を検索する。`control-notes cli -- notes search "volcano" --format json` を実行する。終了コード `0` と stdout が `[]` になる。
- **Proof.** 結果が表示された状態を採取する。`control-notes browser snapshot --aria --path artifacts/search/results.aria.txt` と `control-notes browser screenshot --path artifacts/search/results.png` を実行する。両方のアーティファクトで Notes、クエリ、`Quarterly plan` が識別できる。

## Gotchas

- エディタまたは検索ボックスにフォーカスがある状態で `/` を押すと、検索は開かずテキストが入力される。
- 結果は短いデバウンス後に更新される。固定スリープではなく、結果一覧または空ステータスを待つこと。
- ユーザーが `Include archived` を有効にしない限り、アーカイブ済みノートは除外される。
- CLI のデフォルトは人間可読な出力である。安定したアサーションには `--format json` を使う。
- 結果を開くとブラウザ状態が変わる。別のクエリを証明する前に検索を開き直すこと。
