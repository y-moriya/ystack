# ルーティングマップの例

このファイルを `.cursor/automations/benny/` の外部（例: `.cursor/benny/routing.md`）にコピーし、すべてのプレースホルダーを置き換える。`routing.map_path` をそのコピーに向ける。パックの更新によって上書きされないようにする必要がある。

トリアージスキルはこれをデータとして扱う。ルート選択には報告または原因追跡からの証拠が必要である。キーワードの一致だけでは不十分である。

```yaml
routes:
  - name: "billing-example"
    match:
      product_areas:
        - "billing-area-placeholder"
      code_paths:
        - "billing-code-path-placeholder"
      error_signatures:
        - "billing-error-placeholder"
    destination:
      slack_channel: "billing-channel-placeholder"
      tracker_team: "billing-team-placeholder"
    owners:
      - "billing-owner-placeholder"
    allow_feature_owner_ping: false

  - name: "desktop-example"
    match:
      product_areas:
        - "desktop-area-placeholder"
      code_paths:
        - "desktop-code-path-placeholder"
      error_signatures:
        - "desktop-error-placeholder"
    destination:
      slack_channel: "desktop-channel-placeholder"
      tracker_team: "desktop-team-placeholder"
    owners:
      - "desktop-owner-placeholder"
    allow_feature_owner_ping: false

fallback:
  destination: ""
  owners: []
  allow_feature_owner_ping: false

ping_policy:
  default: "off"
  allow:
    - "configured-feature-owner"
    - "confirmed-regression-author"
  deny:
    - "broad-on-call-group"
    - "unverified-owner"
```

## ルール

- 1つのチームが未一致のすべての報告を受け入れる場合を除き、`fallback.destination` は空のままにする。
- 安定した製品領域、コードパス、エラーシグネチャを使用する。
- 公開用のコピーにプライベートデータを含めない。
- 公開予定の例に生のユーザー ID やチャンネル ID を貼り付けない。
- 対象チームが同意するまで機能オーナーへのメンション（ping）はオフのままにする。
- 再ルーティングは報告者に行き先を伝えるものである。自動化がクロスポストすることは決してない。
