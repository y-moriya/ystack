# Create a note

Create note により、ユーザーはブラウザまたは CLI からタイトル付きノートを保存し、未完成の下書きをキャンセルし、別のユーザー向けビューから保存済みノートを確認できる。

## Sub-features

- `create-open` は各ブラウザ入り口から空のエディタを開く。
- `create-save` はタイトルと本文を永続化する。
- `create-cancel` は未完成のブラウザ下書きを破棄する。
- `create-cli` は端末から同じ形状のノートを作成する。

## How to get to it (user POV)

- ブラウザのツールバーで `New note` ボタンを選択する。
- 編集可能フィールド外にフォーカスがある状態でブラウザ上で `n` を押す。
- 端末で `notes create --title <title> --body <body>` を実行する。

## Driving it with control-notes

Preconditions:

- Notes が `http://127.0.0.1:4173` で正常稼働している。
- `Release checklist` というタイトルのノートが存在しない。
- `control-notes doctor` が期待する URL と使い捨てデータディレクトリを報告する。

- **Open editor.** `New note` を選択する。`control-notes browser click --role button --name "New note"` を実行する。`Note editor` という名前のフォームが現れ、`Title` テキストボックスにフォーカスが当たる。
- **Enter content.** タイトルと本文を入力する。`control-notes browser fill --role textbox --name "Title" --value "Release checklist"` と `control-notes browser fill --role textbox --name "Body" --value "Tag and publish"` を実行する。`Save note` ボタンが有効化される。
- **Save note.** `Save note` を選択する。`control-notes browser click --role button --name "Save note"` を実行する。`Note saved` というステータスが現れ、見出しが `Release checklist` になる。
- **Confirm persistence.** ノート一覧へ戻り、そのノートを開き直す。`control-notes browser click --role link --name "All notes"` と `control-notes browser click --role link --name "Release checklist"` を実行する。エディタに保存済みの両方の値が表示される。
- **Cancel draft.** 新しいノートを開き、`Discard me` を入力して `Cancel` を選択する。`control-notes browser click --role button --name "New note"`、`control-notes browser fill --role textbox --name "Title" --value "Discard me"`、`control-notes browser click --role button --name "Cancel"` を実行する。ノート一覧へ戻り、`Discard me` リンクが存在しない。
- **CLI entry.** 2つ目のノートを作成する。`control-notes cli -- notes create --title "CLI note" --body "Created from terminal" --format json` を実行する。終了コード `0` と stdout に新しいノート ID とタイトルが含まれる。
- **Proof.** `All notes` から保存済みノートを両方開き直す。`control-notes browser snapshot --aria --path artifacts/create-note/list.aria.txt` と `control-notes browser screenshot --path artifacts/create-note/list.png` を実行する。アーティファクトに `Release checklist` と `CLI note` が表示される。

## Gotchas

- テキストボックスにフォーカスがある状態で `n` を押すと、新規エディタは開かず文字が入力される。
- タイトルは保存時にトリムされる。下書き入力値ではなく、描画されたタイトルを検証する。
- 保存ステータスだけでは証明として不十分である。一覧からノートを開き直すこと。
- フィクスチャのクリーンアップ時に `Release checklist` と `CLI note` は削除するが、それらの証明アーティファクトは残す。
