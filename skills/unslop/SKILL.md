---
name: unslop
description: "あらゆる文章から AI特有の言い回し（AI tells）を削除する。"
disable-model-invocation: true
---

# スロップ除去（Unslop）

AI パターンを取り除くようにテキストを編集する。以下のパターンをスキャンし、書き直す。意味を保持し、意図されたトーンに合わせる。

ルール番号は他スキルが参照する固定 ID である。削除されたルールは欠番のまま残す。

3. 事実を加えない末尾の "-ing" 句（"highlighting..."、"ensuring..."）を使わない。
5. 曖昧な出典表現（"experts believe" 等）を使わない。情報源を明記するか削除する。
7. AI 語彙を使わない：additionally、crucial、delve、enhance、foster、landscape、pivotal、showcase、testament、underscore、vibrant。
8. "serves as"、"stands as"、"boasts"、"features" ではなく、"is" や "has"（〜である、〜を持つ）を使う。
9. 「X だけでなく Y（not just X, but Y）」を使わない。要点を直接述べる。
10. 無理に3つ組にまとめない。
11. 1つのものには1つの名称を使い、言い換えずに繰り返す。
12. X と Y が実際の尺度上にない限り、「X から Y まで（from X to Y）」を使わない。
13. 長ダッシュ（em dash）、二分ダッシュ（en dash）、ダッシュ代わりのハイフンを使わず、その代用の丸括弧も使わない。句点（ピリオド）や読点（コンマ）を使う。
14. コロンはリストや例の前にのみ置き、文中の接続詞としては使わない。
15. すべての固有名詞や頭字語を太字にしない。
16. 行の内容を言い直すだけの太字ラベル＋コロン（"**Performance:** Performance improved..."）を使わない。句点（ピリオド）で終わり新しい詳細を加える太字のリードインは許容する。
17. 見出しは文頭のみ大文字（sentence case）にする。
18. 装飾目的の絵文字を使わない。
19. ストレートクォート（直線の引用符）を使う。
20. チャットボット風の定型句（"I hope this helps!"、"Let me know if..." 等）を使わない。
22. 称賛や同意の前置きを使わない。直接本題に入る。
23. フィラー（冗長語）を削る。"In order to" は "to" にする。"it is important to note that" は削除する。
24. ぼかし表現は多くても1つ（"may" 等）にとどめる。
25. 汎用的な結びを書かない。具体的な計画や事実を述べる。
26. 抽象的な比喩名詞（substrate、wedge、vector、nexus、primitive、harness、surface、scaffolding、paradigm、ratchet、north star、flywheel）を使わない。具体的な語を使う。
27. 印象ではなく動作を述べる。仕組みや数値を明記する。別プロジェクトのドキュメントにそのまま流用できるような文は削る。
28. 1文に1つの考えを書く。読み返さなければならない文は分割する。
29. 能動態を使う。行為者が不明または重要でない場合を除き、行為者を明記する。
30. 副詞を削るか、より強い動詞を使う。数値を示す。
31. 平易な語を使う。"utilize" や "leverage" ではなく "use" を使う。
32. 文字通りの表現がある場合は、比喩、警句、コードの擬人化、比喩的動詞を使わない。
33. 冠詞や動詞を省かず完全な文を書く。矢印記号や略語は文字で書き下す。
