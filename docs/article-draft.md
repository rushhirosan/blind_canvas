# 記事草稿 — Voice Canvas（Zennfes Autumn 2026 / AmiVoice 日常部門）

状態: **公開前草稿**（2026-12-01）。公開・応募は所有者承認後のみ（REQ-CT-003）。  
デモ動画・公開URL・人の声10種の実測表は [DEMO_CHECKLIST.md](DEMO_CHECKLIST.md) で収集予定。世界初・競合ゼロは書かない。

---

## タイトル案

声だけで絵を再現する Web ゲームを作った — AmiVoice WebSocket・型付きコマンド・Blind採点

## 想定読者

- AmiVoice API を試したい個人開発者
- 音声を「入力欄の代替」ではなく体験の中心に据えたい人
- リアルタイム認識の確定タイミングや中継サーバの設計に興味がある人

## 作ったもの

**Voice Canvas** — お題の絵を見ながら、図形・色・位置・大きさを**声だけ**で指示する日本語 Web ゲーム。  
自分が描いた作品は最後まで見えず、結果発表で正解とのギャップと点数を楽しむ。  
（旧仮称 Blind Canvas。視覚障害啓発の The Blind Canvas Project とは無関係。）

- 公開デモ: `（未公開・プレースホルダ）`
- リポジトリ: `（公開方針は所有者判断）`
- すぐ遊ぶ: Classic（正解は見える／作品は見えない）・Normal・60秒
- 追加モード: Practice / Memory / Full Blind（設定から。Memory系は観察フェーズあり）
- お題: 20ステージ（Easy6 / Normal6 / Hard5 / Expert3）

（ここにデモ GIF / 30〜60秒動画 — DEMO_CHECKLIST 参照）

## なぜ作ったか

コンテストの日常部門で、「便利な文字起こし」ではなく**声がゲームそのもの**になる体験を出したかった。  
マウスでトレースする模写ではなく、「伝えたつもり」と実際の図形配置のズレが笑いと再挑戦を生む、という仮説。

## アーキテクチャ（要約）

```text
Browser (React)
  ├─ AudioWorklet: 実 sampleRate → 16kHz s16le PCM
  ├─ SpeechAdapter: mock(text) / AmiVoice(WebSocket)
  └─ 純粋ロジック: parser / reducer / Hungarian scoring
        │  same-origin /ws/speech
Backend (FastAPI)
  ├─ 契約検証・Origin・速度/総量・同時接続・日次予算
  └─ AmiVoice nolog WebSocket（キーはサーバのみ）
```

要点:

1. **確定(final)だけをコマンド適用**し、途中結果(partial)は表示専用
2. **辞書にない語は推測しない**（誤認識を図形に勝手に当てはめない）
3. **APIキーはブラウザに出さない**。上流は `.../nolog/` 固定
4. 採点は同種図形の最大重みマッチング（Hungarian）。タイムは表示のみで点数に加えない
5. Memory / Full Blind は準備完了後に観察し、**観察中は音声を送らない**

## コマンド設計の工夫

1発話 = 1命令。「と」でつなぐ複数指示は拒否し、チュートリアルで明示する。

例:

- 「真ん中に赤い丸を描いて」
- 「その上に青い三角形」
- 「少し小さくして」
- 「完成」

AmiVoice の途中確定で「真ん中に」だけが final になる問題には、`postTime` 調整・断片の連結・音声モードのストップワード待ちで対処した（詳細は SPEECH / COMMANDS）。

## 失敗例（合成音声・実測メモ）

TASK-009 より（人の声の体系表は [DEMO_CHECKLIST.md](DEMO_CHECKLIST.md) 収録後に追記）:

| 入力 | 結果 | 学び |
|---|---|---|
| Eddy「中央に赤い丸を描いて」 | 正しく認識 | — |
| Kyoko「中央に…」 | 「ジュノーに」「順応に」等へ誤認識 | 例文は「真ん中に」も案内。パーサーは推測せず拒否 |
| 無効キー | `UPSTREAM_AUTH` | キー非露出を確認 |

## セキュリティ・コスト

- 録音前に外部送信の同意（省略不可）
- 開始操作前は AmiVoice へ音声を送らない（Ready 中のマイク使用中表示は許容）
- 日次送信上限・同時接続・Origin 許可リスト
- nolog は単価が高めでも、保存しない方針を優先（ADR-010）

## 再現手順（読者向け）

1. README の「APIキーなし（mock）」で起動
2. ホームで「すぐ遊ぶ」（初回は遊び方）または「設定」→ テキスト入力 → Easy / house-01
3. 発話例どおり入力 → 100点
4. 音声はキー設定後。課金・クーポンは公式ダッシュボードで確認

Docker（同一オリジン配信）:

```bash
docker build -t blind-canvas .
docker run --rm -p 8000:8000 \
  -e SPEECH_PROVIDER=mock \
  -e ALLOWED_ORIGINS=http://localhost:8000 \
  blind-canvas
```

（AmiVoice 本番は `SPEECH_PROVIDER=amivoice` とキーを**実行時環境変数**で渡す。イメージに焼かない）

## 制限・未実装

- 回転文法・複数命令は保留（プレイテストで判断）
- iOS Safari / Android 実機確認は公開前に明記（未確認なら README に書く）
- 利用計測は未導入（P1・承認後）

## おわりに

（公開後に追記。謝辞・コンテスト応募の案内）

---

## 著者チェックリスト（公開前）

- [ ] デモ 30〜60秒を収録し埋め込み（[DEMO_CHECKLIST.md](DEMO_CHECKLIST.md)）
- [ ] 実AmiVoiceで10種以上の発話・時間切れ・明示終了を表に書く
- [ ] 公開URLと起動手順が記事単体で辿れる
- [ ] 秘密情報・生の認識全文の貼り付けがない
- [ ] 「世界初」等の未確認主張がない
- [ ] 第三者プレイテスト実施または未達理由を明記（[playtest/](playtest/PLAYTEST_GUIDE.md)）
- [ ] [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) が公開可
- [ ] 所有者承認のうえ Zenn 公開 → コンテスト応募ボタン
