# 外部ホスティングと配布の選択肢（`antigravity/hosting/README.md`）

`ystack` は GitHub 上で **public（公開）** リポジトリ（デフォルトブランチ `antigravity`）として配布しているため、どの環境からでも追加設定なしでインストールできます。  
さらに、翻訳対比レビューサイト（`tools/review-site`）を外部公開したい場合や独自のカタログ配布を行いたい場合は、以下の選択肢を活用できます。

---

## 1. ドキュメント・翻訳対比レビューサイト（`tools/review-site`）のホスティング

`tools/review-site`（VoidZero / Vite+ スタック）は、`pnpm --dir tools/review-site build` で `dist/` 配下に **完全な静的サイト**（`index.html`、`assets/*`、`data/manifest.json`、`data/docs/*.json`）を生成します。バックエンドや Git 実行環境は本番サーバーに不要です。

### 選択肢 A: ローカル / Tailscale 公開（最速）

```bash
pnpm --dir tools/review-site build
pnpm --dir tools/review-site preview -- --host 0.0.0.0 --port 4173
```

- Tailscale 導入済み環境では `tailscale serve --bg 4173` で自分の Tailnet 内限定 HTTPS URL として安全にホストできます。

### 選択肢 B: Cloudflare Pages（公開・Access 制限どちらも可能）

```bash
pnpm --dir tools/review-site build
npx wrangler pages deploy tools/review-site/dist --project-name ystack-docs
```

### 選択肢 C: GitHub Pages（自動デプロイ設定済み）

[`.github/workflows/deploy-review-site.yml`](../../.github/workflows/deploy-review-site.yml) により、`ja` または `antigravity` ブランチへのプッシュ時（および手動実行時）に両ブランチを自動ビルドし、GitHub Pages へ公開します。

- `upstream` 対 `ja`: https://y-moriya.github.io/ystack/
- `upstream` 対 `antigravity`: https://y-moriya.github.io/ystack/antigravity/

---

## 2. Antigravity プラグインのワンコマンド配布

### 方法 A: Antigravity CLI ネイティブ導入（最推奨・OS 非依存）

```bash
agy plugin install https://github.com/y-moriya/ystack
```

### 方法 B: スクリプトによるワンコマンド導入

**Windows (PowerShell):**
```powershell
irm https://raw.githubusercontent.com/y-moriya/ystack/antigravity/antigravity/install.ps1 | iex
```

**macOS / Linux / WSL:**
```bash
curl -fsSL https://raw.githubusercontent.com/y-moriya/ystack/antigravity/antigravity/install.sh | bash
```

### 方法 C: `marketplace.json` / `.zip` によるカタログ配布

複数プラグインを束ねたチーム用マーケットプレイスを作る場合は、`marketplace.json` に本リポジトリを登録し、`agy plugin validate <marketplace.json>` で検証できます。
