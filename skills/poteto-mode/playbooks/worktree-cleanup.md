### Worktree and simulator cleanup

1. スナップショットと監査を行う。`df -h /` を記録し、続いて `scripts/worktree-audit.sh [-b <pr-base-ref>] [repo-path]` を実行する（`principle-build-the-lever`）。`-b` なしでは `origin/HEAD` に対して `MERGED` を判定するため、PR が別ブランチをターゲットにしている場合は `-b origin/<branch>` を渡す。手入力の `myrepo-worktrees/x` では `.cursor/worktrees/myrepo/x` にあるものを見落とすため、パスは手入力せず `git worktree list` から読み取る（`principle-encode-lessons-in-structure`）。各 worktree をサイズ、経過時間、マージ状態、未コミット作業、PR 状態、最後に触れた最新チャットで分類し、区分（バケット）を提案する。トランスクリプトのスキャンは遅いためバックグラウンドで実行する。
2. 区分は助言であり、削除許可ではない。ピン留め済みおよびアクティブなチャットこそが本物の根拠である（`principle-prove-it-works`）。ユーザーまたはサイドバーからその一覧を取得し、すべての候補と突合する。ツールがユーザーがピン留めしていた worktree を `safe` と判定した実例があるため、ピン留めの一覧を優先する。
3. 削除前に使用状況を検証する。すべての `verify-recent-chat` 行および疑問がある対象について、サブエージェントをファンアウトしてトランスクリプトを読み、そのチャットがピン留め中または継続中かと、どの worktree に触れているかを報告させる（`principle-guard-the-context-window`、トランスクリプトは巨大なため）。ピン留めされたチャットは、バックグラウンドサブエージェント経由で隣接する worktree に arena や再現用ツリーを作成することがあり、名前がサイドバーに出なくても使用中となる。Subagents セクションに従って、各サブエージェントの推論レベルを作業内容に合わせて選ぶ。
4. 不可逆な損失の前で停止する。`wip:N` は未コミットの追跡対象変更が N 件あることを示す。クリーンな worktree の削除はブランチから復元できるが、未コミットの作業は失われるため、先に差分（diff）を提示して判断を仰ぐ。`scratch:N` は未追跡の使い捨てファイルであり破棄して安全だが、ファイル名を明示する。Autonomy に従い、クリーンかつマージ済みで未使用のものはそのまま進める。`wip` および使用中のものは停止する。
5. 確定した対象を削除（prune）する。パスごとに `git worktree remove --force <path>` を実行する。git の無視対象ビルド成果物でディレクトリが残る場合は `rm -rf` してから `git worktree prune` を実行する。ブランチ参照は残るためコミットは失われない。`df -h /` と再一覧取得で確認する。
6. シミュレーターおよびその他の容量回収対象。シミュレーターは通常次に大きな削減対象になる。`xcrun simctl --set testing delete all`（XCTestDevices クローン）、`xcrun simctl delete unavailable`、および `xcrun simctl runtime list` を確認した上で古いランタイムに対する `runtime delete <id>` を実行する。さらに必要な場合は Xcode の `DerivedData` と `iOS DeviceSupport`、`~/Library/Application Support/Cursor`（`state.vscdb.backup`、およびワークスペースとして開いたフォルダ名が付いた `<root>` が肥大化する `snapshots/roots/<root>`）、パッケージキャッシュ（pnpm、uv、brew、yarn）を対象にする。ユーザーが保持を指定していないキャッシュのみを削除する。

これはミスを止めるコードレビューが存在しないままユーザーの状態を削除する唯一のプレイブックであるため、上記のゲートがレビューの役割を果たす。

**回答：** 実行前後の `df -h /` と回収した容量、削除した worktree 一覧、残した各 worktree の1行理由（どのチャットが使用中か、または未コミット作業があるか）。
