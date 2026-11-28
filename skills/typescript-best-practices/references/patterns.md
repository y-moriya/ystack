# TypeScript パターン

`SKILL.md` の各ルールに対応するコード例である。根底にある原則は言語非依存である。**type-system-discipline** および **boundary-discipline** 原則スキルを参照。

## ブランド型（Branded types）

プリミティブにブランドを付けて混同を防ぐ。境界で一度だけ検証し、後続コードはその型を信頼する。

```ts
type AgentId = string & { readonly __brand: "AgentId" };

function isAgentId(input: string): input is AgentId {
  return isUUID(input);
}

function parseAgentId(input: string): AgentId {
  if (!isAgentId(input)) throw new Error(`Invalid agent id: ${input}`);
  return input;
}

function focusAgent(id: AgentId): void {
  /* input is trusted */
}
```

`readonly __brand: 'X'` の形式に揃える。独自の規約を作らない。

## 判別共用体（Discriminated unions）

リテラル判別子でバリアントをモデル化する。すべてのバリアントが同じフィールド名を共有し、各バリアントの値が固有であるため、あり得ない組み合わせを表現できなくなる。

```ts
// Don't. Boolean + optionals lets contradictory states exist.
type DiffState = { loading: boolean; diff?: GitDiff; error?: string };

// Do. Only valid states exist.
type DiffState =
  | { kind: "loading" }
  | { kind: "ready"; diff: GitDiff }
  | { kind: "error"; error: string };
```

判別子名（`kind`、`type`、`tag`）を1つ選び、一貫して使う。

## 構成的モデリング（Constructive modeling）

緩い型を実行時チェックで制限するのではなく、すべて合法な部品から型を構築する。

可変長タプルによる非空配列：

```ts
type NonEmpty<T> = [T, ...T[]];

// Don't: T[] plus a length check every caller must repeat
function pickWinner(entries: string[]): string {
  if (entries.length === 0) throw new Error("no entries");
  return entries[Math.floor(Math.random() * entries.length)];
}

// Do: an empty value of the type can't exist
function pickWinner(entries: NonEmpty<string>): string {
  return entries[Math.floor(Math.random() * entries.length)];
}
```

通常の `T[]` が渡された箇所では、ガードで一度絞り込む。これにより事実が型に引き継がれる：

```ts
const isNonEmpty = <T>(arr: T[]): arr is NonEmpty<T> => arr.length > 0;
```

ペアによる偶数長：

```ts
type Pairs<T> = [T, T][];
```

開始時刻と期間による時間範囲：

```ts
// Don't: a comment holds the invariant
type TimeRange = { start: Date; end: Date }; // start <= end

// Do: a negative range can't be written; derive end when needed
type TimeRange = { start: Date; durationMs: number };
```

`durationMs` は通常の `number` のままにする。「ブランド型」に従ってブランド化するのは、期間が期待される場所に生の数値が渡される恐れがある場合のみとし、反射的に行わない。不正な状態を構築不能にする表現を選び、その上に必要な読み取り手段（`pairs.flat()` や `rangeEnd()` ヘルパー）を公開する。

## 最小限の全関数的型（Simplest total type）

すべてを厳格化しない。すべての操作が全関数的（total）である場合は `T[]` を維持する：

```ts
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0); // [] is 0, fine
```

緩い型のせいで利用箇所で嘘を強いられる場合に強化する。兆候は `!`、`arr[0] as T`、「起こり得ないはずの」throw である：

```ts
// Don't: partiality smuggled past the compiler
function newestSession(sessions: Session[]): Session {
  return sessions.at(0)!;
}

// Do: strengthen the input; the assertion disappears
function newestSession(sessions: NonEmpty<Session>): Session {
  return sessions[0];
}
```

戻り値を `Session | undefined` に弱めるのも、もう1つの全関数的なシグネチャである。

## `any` より `unknown`

外部データは常に `unknown` とする。使用前に絞り込む。

```ts
// Don't
function handle(input: any) {
  return input.foo.bar;
}

// Do
function handle(input: unknown) {
  if (typeof input === "object" && input !== null && "foo" in input) {
    // narrowed; compiler verifies access
  }
}
```

外部ソースには RPC ペイロード、`JSON.parse`、`postMessage`、IPC、ファイル内容、環境変数、データベース結果が含まれる。

## 手書きガードよりスキーマ

外部データに対してプロパティごとの型ガードを書く前に、リポジトリのランタイムスキーマライブラリと既存スキーマを探す。1つのスキーマに検証を担わせ、そこから TypeScript の型を派生させる。乖離し得るスキーマ・重複インターフェース・ガードを並行保守しない。

```ts
import { z } from "zod";

const UserSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["admin", "member"]),
});

type User = z.infer<typeof UserSchema>;

function parseUser(input: unknown): User {
  return UserSchema.parse(input);
}
```

失敗が想定内の分岐である場合は `safeParse` を使う。リポジトリが別のスキーマライブラリを使っている場合は同等の推論ヘルパーを使う。1つのガードのために新しいスキーマ依存関係を追加しない。このルールはコードベースが既に信頼しているスキーマシステムを優先する。

## `as` キャスト禁止

すべての `as` は潜在的なランタイムクラッシュである。型システムが主張を検証した後でのみキャストする。

```ts
import { z } from "zod";

// Don't
const user = data as User;

// Don't
function isUser(data: unknown): data is User {
  return typeof data === "object" && data !== null && "id" in data;
}

// Do
const userSchema = z.object({ id: z.string(), name: z.string() });
type User = z.infer<typeof userSchema>;

function parseUser(data: unknown): User {
  return userSchema.parse(data);
}
```

型が先にある場合は、バリデータにそれが証明する型を注釈する。これにより、型より少ない情報しか証明しないバリデータをコンパイラが拒否する。下記のオブジェクトから `name` を削除すると、代入がコンパイルエラーになる。

```ts
type User = { id: string; name: string };

const userSchema: z.ZodType<User> = z.object({ id: z.string(), name: z.string() });
```

既存コードから `as` をリファクタリングで除去する際は、TypeScript が推論できない理由を特定する：

- 判別子の欠落：判別子を追加し、判別共用体に切り替える。
- 広すぎるソース型（例：`Record<string, unknown>`）：型を絞り込む。
- 型なし境界：その形状を所有するスキーマでパースする。スキーマが存在しない箇所にのみ追加する。
- 本質的に表現不能：ブランド型または `satisfies` を使う。

## 絞り込みの優先順位

最善から最終手段の順：

1. **判別共用体の switch / if。** コンパイラが自動で絞り込む。
2. **`in` 演算子。** `"key" in obj` でそのキーを持つバリアントへ絞り込む。
3. **`typeof` / `instanceof`。** プリミティブとクラスインスタンス向け。
4. **ユーザー定義型ガード。** 上記で不十分な場合。
5. **`as` キャスト。** 検証後のみ。

```ts
function area(s: Shape): number {
  if ("radius" in s) return Math.PI * s.radius ** 2; // narrowed to circle
  return s.width * s.height; // narrowed to rect
}
```

## 型ガード

ガードは主張を実際に検証しなければならない。嘘をつくガードは `as` より悪い。

```ts
function isCircle(s: Shape): s is Shape & { kind: "circle" } {
  return s.kind === "circle";
}
```

可能な限り判別子による絞り込みを優先する。

## 網羅性チェック

default 分岐で判別子を `never` 型のローカル変数に代入する。

```ts
// Value-returning switch
function area(s: Shape): number {
  switch (s.kind) {
    case "circle":
      return Math.PI * s.radius ** 2;
    case "rect":
      return s.width * s.height;
    default: {
      const _exhaustive: never = s;
      return _exhaustive;
    }
  }
}

// Void switch
function handle(s: Shape): void {
  switch (s.kind) {
    case "circle":
      drawCircle(s);
      break;
    case "rect":
      drawRect(s);
      break;
    default: {
      const _exhaustive: never = s;
      void _exhaustive;
    }
  }
}
```

値を返す switch では return 形式、文としての switch では void 形式を使う。

## `as` より `satisfies`

`satisfies` はリテラル型を広げずに検証する。

```ts
// Don't. Widens, loses literal types.
const config = { theme: "dark", cols: 3 } as Config;

// Do. Validates AND preserves literal types.
const config = { theme: "dark", cols: 3 } satisfies Config;
// config.theme is "dark" (literal), not string
```

## 境界検証

データが流入する境界で一度だけ検証する。内部では型を信頼する。**boundary-discipline** 原則スキルを参照。

- **ワイヤフォーマット**（proto、JSON-RPC）：前方互換の変更が古いクライアントを壊さないよう、`ignoreUnknownFields` を有効にしてパースする。
- **永続化 JSON：** バージョン付きブロブとし、パース処理を try/catch で囲む。
- コールチェーンの奥深くで**再検証しない**。

## スキーマ派生型

`.proto`、OpenAPI 仕様、GraphQL スキーマ、またはデータベースマイグレーションが既に形状を定義している場合、重複定義せず生成された型から派生させる。

```ts
// Don't. Duplicate shape, drifts when the schema changes.
type CheckSummary = {
  totalCount: number;
  checks: { name: string; status: string }[];
};
function renderChecks(s: CheckSummary) {
  /* ... */
}

// Do. Derive from the generated schema type.
import type { ChecksMessage } from "<generated module>";
function renderChecks(s: Pick<ChecksMessage, "totalCount" | "checks">) {
  /* ... */
}
```

新しいインターフェースを書く前に `Pick`、`Omit`、`Parameters`、`ReturnType`、`Awaited`、`typeof` を検討する。

## オブジェクト引数

```ts
// Don't. Swap two args, still compiles.
openFile(uri, {
  startLineNumber: 10,
  startColumn: 1,
  endLineNumber: 10,
  endColumn: 1,
});

// Do. Order-independent, self-documenting.
openFile({
  uri,
  selection: {
    startLineNumber: 10,
    startColumn: 1,
    endLineNumber: 10,
    endColumn: 1,
  },
});
```

ホットパス（毎フレーム描画、トークナイザ、パーサ、その他アロケーションコストが問題になるタイトなループ内の処理）では省略する。
