---
name: polish-zenn-article
description: Zenn/コンテスト向け日本語記事を明晰化し、AI臭を抑え、応募記事の型に寄せる。Use when editing docs/article-draft.md, Zenn drafts, DEMO writeups, or when the user asks to polish Japanese article prose.
---

# polish-zenn-article

共通ルールはルート AGENTS.md を参照。事実・数値・未検証の改変はしない（REQ-CT / EVIDENCE）。

対象: `docs/article-draft.md` など**読者向け日本語**。SPEC・ADR・TASKS の仕様文体は原則対象外（必要なら明晰化のみ・声の注入はしない）。

根拠の要約: [meiseki（明晰）](https://zenn.dev/bamboo_nova/articles/c782c9de31e24b) → [natural-japanese（リズム）](https://zenn.dev/coji/articles/natural-japanese-ai-smell-lint) / [yomiyasu](https://qiita.com/Oyu3m/items/8efff0925c0994dda6ee)。詳細パターンは [reference.md](reference.md)。

## 手順

1. **対象範囲を確認**する。公開前草稿なら著者メモ（タイトル案・チェックリスト）と読者本文を混ぜない。
2. **事実ロック**: URL、数値、遅延、誤認識例、未収録プレースホルダ、世界初主張の禁止を変えない。不明は推測で埋めない。
3. **明晰化（先）**: 二重否定、「の」連鎖、長い連体修飾、「することができます」、抽象名詞の積み上げをほどく。意味が変わる置換はしない。元から短い文は触らない。
4. **応募記事の型**: 完成物のフック → 先に結論（持ち帰れる判断）→ 失敗と条件付き数字 → 仕組み短く → 再現手順 → 制限。いいね付き応募記事の読み順に合わせる。
5. **自然さ（後）**: 文長にメリハリ（超短文・体言止め・長文を混ぜる）。段落の文数を揃えない。「〜ではなく」の反復、翻訳調、盛り上げ語を減らす。個性の過剰注入はしない。
6. **持ち帰り**は表より番号リストを優先し、用語は一度だけ平易に言い換える（partial=途中、final=確定 など）。
7. **自己点検**（[reference.md](reference.md) のチェックリスト）。直した箇所と、意図的に残した箇所を報告する。
8. 記事改訂なら TASKS / EVIDENCE の該当記録を更新する。公開・応募はしない。

## やってはいけないこと

- 未実測の数字・人の声結果・受賞見込みを足す
- 仕様ドキュメントまでブログ口調に揃える
- lint 通過だけを目的に全文を均質に撫でる
- 秘密情報・認識全文の生ログを記事に入れる
