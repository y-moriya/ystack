---
name: typescript-best-practices
description: "TypeScript ベストプラクティス（TypeScript best practices）。.ts または .tsx ファイルを閲覧・編集する際に使用する。"
paths: ["**/*.ts", "**/*.tsx"]
disable-model-invocation: true
---

# TypeScript ベストプラクティス（TypeScript best practices）

まず **type-system-discipline** 原則スキルを適用する。

| ルール | 要約 |
|------|---------|
| 判別共用体（Discriminated unions） | `kind` リテラル判別子でバリアントをモデル化し、あり得ない状態を表現不能にする。オプショナルフィールドの寄せ集めを作らない。 |
| ブランド型（Branded types） | プリミティブに `& { readonly __brand: "X" }` でブランドを付け、混同を防ぐ。境界で一度だけ検証する。ブランドは検証済みの型ガード（`input is AgentId`）から付与し、`as` からは決して付与しない。 |
| 構成的モデリング（Constructive modeling） | 不正な値を構築できない型構造を作る。非空は `[T, ...T[]]`、偶数長は `[T, T][]`、範囲は `start` と `duration` を使う。実行時ガードや篩型への期待に頼らない。 |
| 最小限の全関数的型（Simplest total type） | すべての操作が全関数的（total）である間は `T[]` を維持する。緩い型のせいで `!`、キャスト、または「起こり得ないはずの」throw が強制される箇所でのみ `NonEmpty<T>` に強化する。 |
| `any` より `unknown` | 外部データは `unknown` とする。 |
| 型ガードよりスキーマ | プロパティごとの型ガードを手書きする前に、リポジトリのランタイムスキーマライブラリを使い、`z.infer` のようにスキーマから型を推論する。 |
| `as` キャスト禁止 | すべての `as` は潜在的なランタイムクラッシュである。キャストは検証後のみ行う。 |
| 絞り込みの優先順位 | 判別子の switch > `in` 演算子 > `typeof`/`instanceof` > ユーザー定義型ガード > `as`。 |
| 型ガード | 主張を実際に検証する必要がある。嘘をつくガードは安全そうに見える名前の裏にバグを隠すため `as` より悪い。命名は `isX` または `hasX` にする。 |
| 網羅性チェック | default 分岐内に `const _exhaustive: never = x;` を書き、新しいバリアント追加時にコンパイラがエラーを出すようにする。 |
| `as` より `satisfies` | リテラル型を広げずに値を検証する。 |
| 境界検証 | データが流入する境界で名前付きドメイン型へパースする。`Record<string, unknown>`（表記を問わず）はそのパースで終える。内部では型を信頼する。**boundary-discipline** 原則スキルを参照。 |
| スキーマ派生型 | 新しいインターフェースを宣言する前に、`Pick`/`Omit`/`Parameters`/`ReturnType`/`Awaited`/`typeof` の利用を検討する。 |
| オブジェクト引数 | 引数順序が自己文書化されるよう、位置引数ではなくオブジェクトを渡す。ホットパス（毎フレーム描画、トークナイザ、パーサ）では省略する。 |
| 実テスト（Real tests） | 実行できるものはモックしない。リーク／破棄チェックを備えたフレームワークの実際のテストプリミティブを優先し、UI は実行中のビルドで検証する。ローカルで実行できないもののみモックする。 |
| 構造化テレメトリ | ID からデバッグするのに十分なコンテキストを含む構造化ロガー診断を優先する。リリースコードに `console.log` を残さない。 |

例：`references/patterns.md`。
