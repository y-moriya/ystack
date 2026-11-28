# ystack 翻訳レビューサイト（VoidZero / Vite+ スタック）

`upstream` ブランチの英語原文と、現在の作業ツリー（`ja` ブランチ）の日本語訳を横に並べて品質確認するためのローカル・静的サイト兼レビュー基盤です。

## 構成技術（VoidZero スタック）

- **Vite+ (`vite-plus` / `vp`)**: 開発サーバー（Vite 8）、バンドラー（Rolldown）、テスト（Vitest）、リント（Oxlint）、フォーマット（Oxfmt）を単一ツールチェーンで統合
- **データパイプライン (`src/vite-plugin-docs.ts`)**:
  - 翻訳ファイルの複製を持たず、`git show upstream:<path>` から原文を、作業ツリーから訳文を直接読み込みます
  - Windows の CRLF / LF 差を正規化したうえで、`翻訳済み` / `未翻訳` / `JA 独自` を自動判定します
  - リポジトリ内の `.md` ファイルを監視し、保存時に画面を自動再読込します（HMR）

## コマンド一覧

`tools/review-site` ディレクトリで以下を実行します。

```bash
pnpm dev      # 開発サーバーを起動 (http://localhost:5173)
pnpm check    # Oxfmt + Oxlint + TypeScript 型チェックを一括実行
pnpm test     # Vitest ユニットテストを実行
pnpm build    # 静的サイトを dist/ へビルド（data/manifest.json と data/docs/*.json も出力）
pnpm preview  # ビルド済み静的サイトをプレビュー
```

ルートディレクトリから起動する場合：

```bash
pnpm --dir tools/review-site dev
```

## 今後の順次翻訳での使い方

1. ブラウザで `http://localhost:5173/` を開き、左ペインの進捗メーターや「未翻訳」フィルタから次に翻訳するファイルを選びます。
2. 画面上部の **「用語集 (GLOSSARY)」** ボタンで `docs/GLOSSARY.md` をモーダル表示しながら翻訳作業を行えます。
3. エディタやエージェントで対象 `.md` ファイルを更新・保存すると、ブラウザ上のステータス（`未翻訳` → `翻訳済み`）、進捗率、見出し・ブロック単位の構造一致チェック（`構造一致` / `構造差分あり`）が自動で更新されます。
