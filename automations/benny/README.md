# benny

benny は、Slack の障害報告向けの 2 つの Cursor オートメーションを提供します。一方は各報告をトリアージします。もう一方は確認されたバグを再現し、小規模なドラフト修正を作成する場合があります。

このディレクトリ内のファイルは、休止状態のセットアップおよびオートメーション用ソースです。スラッシュスキルとしては表示されません。

## セットアップ手順

1. Cursor に [`FOR_AGENTS.md`](./FOR_AGENTS.md) を参照させ、対象リポジトリを指定します。
2. セットアップにより、このディレクトリ全体を対象リポジトリの `.cursor/automations/benny/` にマージします。ローカル編集を上書きせず、コピー先にのみ存在するファイルを保持して競合を確認する必要があります。
3. 共有依存関係のために、セットアップにより対象リポジトリの `.cursor/settings.json` で pstack を有効化します。

```json
{
	"plugins": {
		"pstack": { "enabled": true }
	}
}
```

4. ユーザー所有の設定は、コピーされたパックの外部（例: `.cursor/benny/`）に保持します。[`configuration.example.yaml`](./templates/configuration.example.yaml) と [`feature-map.example.md`](./skills/reproduce-and-fix-issues/references/feature-map.example.md) を調整してください。
5. どちらのオートメーションを有効化する前にも、`.cursor/settings.json`、`.cursor/automations/benny/`、およびシークレットを含まない設定をコミットします。
6. 各新規オートメーションのドラフトを確認するか、既存のオートメーションをそれぞれのエディターで更新します。その後、無害なテスト報告を送信し、ソースチャンネルへのすべての投稿が元のスレッド内に留まることを確認してください。
