---
name: create-stage
description: Blind Canvasのステージ追加・修正・再現性検証に使用する。
---

# create-stage

共通ルールはルートAGENTS.mdを参照。

## 手順

1. STAGES、DRAWING、COMMANDS、SCORINGとstage.schema.jsonを読む。
2. 難易度ごとの図形数とオリジナルのテーマを確認。
3. 発話列を先に設計し、白紙から実パーサー・reducerで生成した図形を正解にする。
4. ID・境界・サイズ・回転・描画順・難易度を検証。100点再現と見た目を確認。
5. 発話fixtureは公開プレイ画面に出さない。ステージ一覧・テスト・TASKSを更新。
