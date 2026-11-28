# Architecture v0.3.0

## 9. 技術アーキテクチャ

### 9.1 推奨技術スタック

| レイヤー | 技術 | 選定理由 |
|---|---|---|
| Frontend | React + TypeScript + Vite | ゲーム状態・UIを分離し、Cursorで変更しやすい |
| Styling | CSS Modules または通常のCSS（統一） | 外部UIライブラリへの依存を減らす |
| 描画 | SVG | 図形データと描画が一対一に対応 |
| 音声キャプチャ | Web Audio API + AudioWorklet | ストリーミングPCMを作成 |
| Backend | Python 3.11+ / FastAPI / Uvicorn | Pythonの経験を活かしつつ非同期WebSocketを扱える |
| 外部API | AmiVoice API WebSocket | リアルタイムの認識と確定結果 |
| 保存 | なし（P1で localStorage） | MVPではDB不要 |
| テスト | Vitest / pytest / Playwright | ロジック・通信・E2Eの独立テスト |
| デプロイ | Docker + Fly.io（候補） | WebSocket対応の単一サービス構成 |

- 本番はViteビルド済み静的ファイルをFastAPIから配信し、同一オリジンにする。開発はVite proxyで `/api` と `/ws` をFastAPIへ中継。
- 共有PNGはフロント側で生成。P0では分析SDK・DB・追跡を追加しない。
- FastAPIはAPIキー保護とAmiVoiceへの中継に限定。ゲームルールと採点はフロント側に配置する。P2ランキング導入時はサーバ側検証を追加。
- バージョンは実装時点で安定版を確認し、依存関係を固定する。

### 9.2 全体構成

```mermaid
flowchart LR
    MIC[Browser microphone] --> AW[AudioWorklet / PCM]
    AW --> WS[FastAPI WebSocket relay]
    WS --> AV[AmiVoice WebSocket API]
    AV --> WS
    WS --> STT[Speech adapter]
    STT --> P[Japanese command parser]
    P --> R[Game reducer]
    R --> SVG[SVG renderer]
    R --> SC[Scoring engine]
    JSON[Stage JSON] --> SC
    JSON --> SVG
    SC --> RESULT[Result UI]
```



### 9.3 ディレクトリ構成
実装予定の構成は次の通り。現時点ではソース未生成。
```text
blind-canvas/
├── README.md
├── START_HERE.md
├── AGENTS.md
├── CLAUDE.md
├── docs/                    # SPEC, specs, ADR, TASKS, etc.
├── .cursor/rules/           # scoped .mdc files
├── .claude/skills/          # shared SKILL.md files
├── contracts/
├── examples/
├── scripts/
├── archive/
├── .env.example
├── .gitignore
├── Dockerfile
├── frontend/
│   ├── package.json
│   ├── vite.config.ts
│   ├── public/worklets/pcm-capture.js
│   ├── src/
│   │   ├── app/                 # 画面遷移・共通UI
│   │   ├── components/          # timer, canvas, mode selector 等
│   │   ├── features/game/       # 状態機械・reducer・型
│   │   ├── features/speech/     # adapter, mock, microphone
│   │   ├── domain/commands/     # 正規化・辞書・パーサー
│   │   ├── domain/drawing/      # 図形・座標・描画規則
│   │   ├── domain/scoring/      # matching・採点
│   │   ├── data/stages/         # JSON・スキーマ検証
│   │   └── styles/
│   └── tests/
├── backend/
│   ├── pyproject.toml
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── api/speech.py
│   │   ├── services/amivoice.py
│   │   └── services/limits.py
│   └── tests/
└── e2e/
```

## AI開発用ファイル
ルートAGENTS.md / CLAUDE.md、.cursor/rules、.claude/skills、docs/specs、docs/adr、contractsを追加する。旧project.mdcは作成不要。

## 共通技術規約
- TS strict、anyの安易な使用は禁止。純粋関数でparser/reducer/scoringを分離。
- Pythonは型ヒントと明示的な入出力モデル、非同期処理の確実な解放。
- 同一オリジンを基本とし、追加依存は必要性を説明する。
- テストはネットワークなしで実行可能にし、実APIテストを分離。
- ロックファイルをコミットし、安定版を実装時に確認。
