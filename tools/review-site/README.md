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

## GitHub Pages 自動公開（常に最新ブランチを反映）

`.github/workflows/deploy-review-site.yml` により、`ja` または `antigravity` ブランチへのプッシュ時（および手動実行時）に両ブランチを比較ビルドして GitHub Pages へ自動公開します。

- `https://y-moriya.github.io/ystack/`（`upstream` vs `ja`）
- `https://y-moriya.github.io/ystack/antigravity/`（`upstream` vs `antigravity`）

ビルド時に以下の環境変数で比較対象とサイトバリアントを切り替えられます：

- `REVIEW_UPSTREAM_REF`: 原文側の Git ref（既定: `upstream`）
- `REVIEW_TARGET_REF`: 比較対象側の Git ref（未指定時は現在の作業ツリー）
- `REVIEW_TARGET_LABEL`: 画面表示用のターゲット名（既定: `REVIEW_TARGET_REF` または `working tree`）
- `REVIEW_SITE_VARIANT`: サイドバーのブランチ切替リンク生成モード（`ja` または `antigravity`）
- `REVIEW_SITE_BASE`: Vite の `base` パス（既定: `./`）

## 今後の順次翻訳での使い方

1. ブラウザで `http://localhost:5173/` を開き、左ペインの進捗メーターや「未翻訳」フィルタから次に翻訳するファイルを選びます。
2. 画面上部の **「用語集 (GLOSSARY)」** ボタンで `docs/GLOSSARY.md` をモーダル表示しながら翻訳作業を行えます。
3. エディタやエージェントで対象 `.md` ファイルを更新・保存すると、ブラウザ上のステータス（`未翻訳` → `翻訳済み`）、進捗率、見出し・ブロック単位の構造一致チェック（`構造一致` / `構造差分あり`）が自動で更新されます。

## 段落別 AI 解説・要約

原則スキル全 24 件および主要ドキュメント（`skills/poteto-mode/SKILL.md`、`skills/yu-mode/SKILL.md`、`docs/guide/08-principles.md`）には、各段落の「なぜ必要か」「得られるメリット」「原文・訳文のポイント」をまとめた静的解説データを同梱しています。初期状態では各段落の下に折り畳みバーとして配置されており、上部ツールバーから一括開閉や表示切り替えが可能です。

### 他ドキュメントへの解説追加方法

`tools/review-site/content/explanations/<docId>.json`（`<docId>` はリポジトリ相対パスの `/` を `__` に置換した名前、例: `skills__architect__SKILL.md.json`）を追加すると、ビルド時に自動で各ドキュメントの JSON へ統合されます。

```json
{
  "docPath": "skills/architect/SKILL.md",
  "paragraphs": [
    {
      "sectionIndex": 0,
      "blockIndex": 0,
      "summary": "1行の簡潔な要約",
      "whyNeeded": "なぜこの記述・原則が必要か",
      "benefits": "従うことで得られるメリット",
      "translationNote": null
    }
  ]
}
```
