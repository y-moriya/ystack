# 外部ホスティングと配布の選択肢（`antigravity/hosting/README.md`）

`ystack` リポジトリは **private（非公開）** のまま運用する前提ですが、用途に応じて以下の外部ホスティング・ワンコマンド配布の選択肢を活用できます。

---

## 1. ドキュメント・翻訳対比レビューサイト（`tools/review-site`）のホスティング

`tools/review-site`（VoidZero / Vite+ スタック）は、`pnpm --dir tools/review-site build` で `dist/` 配下に **完全な静的サイト**（`index.html`、`assets/*`、`data/manifest.json`、`data/docs/*.json`）を生成します。バックエンドや Git 実行環境は本番サーバーに不要です。

### 選択肢 A: ローカル / Tailscale プライベート公開（最速・リポジトリ非公開のまま）

```bash
pnpm --dir tools/review-site build
pnpm --dir tools/review-site preview -- --host 0.0.0.0 --port 4173
```

- Tailscale 導入済み環境では `tailscale serve --bg 4173` で自分の Tailnet 内限定 HTTPS URL として安全にホストできます（外部インターネットへ非公開のままスマホ・別 PC から閲覧可能）。

### 選択肢 B: Cloudflare Pages + Cloudflare Access（非公開外部ホスティング推奨）

GitHub リポジトリを private のまま維持しつつ、認証付き（Zero Trust / Cloudflare Access）の外部サイトとしてホストできます。

```bash
pnpm --dir tools/review-site build
npx wrangler pages deploy tools/review-site/dist --project-name ystack-docs
```

- Cloudflare Zero Trust で自分のメールアドレスのみ許可する Access ポリシーを掛ければ、非公開ドキュメントサイトとしてどの端末からでも参照できます。

### 選択肢 C: GitHub Pages（GitHub Pro / Enterprise の Private Pages 利用時）

ビルド成果物 `tools/review-site/dist/` を静的アーティファクトとしてデプロイできます（リポジトリの visibility は指示があるまで **private のまま維持**してください）。

---

## 2. Antigravity プラグインのワンコマンド配布の選択肢

Antigravity の `agy plugin` CLI は、ローカルディレクトリ・`.zip`（ローカルまたは HTTPS URL）・GitHub リポジトリ URL・`marketplace.json` の各形式に対応しています（`agy plugin validate --help` 参照）。

### 選択肢 A: プライベート GitHub リポジトリから直接導入（推奨・追加サーバー不要）

GitHub 認証済みのマシンなら、以下の1コマンドで導入できます。

**Windows (PowerShell):**
```powershell
git clone -b antigravity --single-branch https://github.com/y-moriya/ystack.git "$env:USERPROFILE\.gemini\cache\ystack-src"; powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\cache\ystack-src\antigravity\install.ps1"
```

**macOS / Linux / WSL:**
```bash
git clone -b antigravity --single-branch https://github.com/y-moriya/ystack.git ~/.gemini/cache/ystack-src && bash ~/.gemini/cache/ystack-src/antigravity/install.sh
```

### 選択肢 B: 外部ホスティングした静的 `.zip` / `marketplace.json` から導入

チーム配布や複数マシンへの配布を増やしたい場合は、ビルドした `ystack.zip` と `marketplace.json` を Cloudflare R2 / Cloudflare Pages（アクセス制限付き）などに配置し、`agy plugin validate <URL>` / `agy plugin install` の配布元として利用できます。

```json
{
  "name": "ystack-private-marketplace",
  "plugins": [
    {
      "name": "ystack",
      "version": "0.15.48-ag.1",
      "source": "https://your-private-host.example/ystack-0.15.48-ag.1.zip"
    }
  ]
}
```
