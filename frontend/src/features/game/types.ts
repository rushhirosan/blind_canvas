import type { Artwork } from '../../domain/artwork';
import type { GameConfig, Stage } from '../../domain/drawing/types';
import type { ScoreResult } from '../../domain/scoring/types';
import type { InputMode } from '../speech/factory';

/** docs/specs/GAME.md 11。Memory / Full Blind は OBSERVING を挟む。 */
export type GamePhase =
  | 'IDLE'
  | 'CONFIG'
  | 'PREPARING'
  | 'READY'
  | 'OBSERVING'
  | 'STARTING'
  | 'PLAYING'
  | 'FINALIZING'
  | 'RESULT'
  | 'ERROR';

export type { InputMode };

export type ErrorKind = 'mic_denied' | 'mic_unsupported' | 'connection' | 'api' | 'unknown';

export type GameError = { kind: ErrorKind; message: string };

export type Notice = { kind: 'success' | 'error' | 'info'; text: string };

/** 確定発話1件の記録（学習・デバッグ用。作品の座標は含めない）。 */
export type TranscriptEntry = {
  text: string;
  /** applied=作品に反映 / rejected=拒否 / finish=終了 / confirm=全消去確認中 / info=確認応答など */
  status: 'applied' | 'rejected' | 'finish' | 'confirm' | 'info';
  detail: string;
  /** 拒否時の言い方ヒント */
  tip?: string;
};

export type FinalizeReason = 'command' | 'button' | 'deadline';

/** 中断・結果からの戻り先。すぐ遊ぶ(IDLE)はホーム、設定経由は設定。 */
export type ReturnTo = 'idle' | 'config';

export type GameResult = {
  score: ScoreResult;
  /** 終了待ちのタイムアウト等で通信が不完全だった場合 true（通常スコアとして保存・共有しない） */
  incomplete: boolean;
  reason: FinalizeReason | 'timeout';
  /** 描画開始から終了操作までの経過(ms)。点数には加えない（SCORING 7.3）。 */
  elapsedMs: number;
};

export type GameState = {
  phase: GamePhase;
  /** ゲームごとに増える。古いセッションのイベントを無視するために使う（REQ-GM-004）。 */
  sessionId: number;
  /** 中断時の戻り先。BEGIN 時点の画面に依存する。 */
  returnTo: ReturnTo;
  config: GameConfig | null;
  stage: Stage | null;
  /** text: 開発・練習用のテキスト入力(mock) / voice: マイク + AmiVoice */
  inputMode: InputMode;
  artwork: Artwork;
  /** performance.now() 基準の描画期限(ms) */
  deadline: number | null;
  /** performance.now() 基準の観察期限(ms)。Memory系のみ。 */
  observeDeadline: number | null;
  /** performance.now() 基準の描画開始時刻。結果のタイム表示用。 */
  startedAt: number | null;
  /** FINALIZING に入った時刻。経過時間の算出に使う。 */
  endedAt: number | null;
  partialText: string;
  transcripts: TranscriptEntry[];
  notice: Notice | null;
  appliedSegmentIds: number[];
  /**
   * AmiVoiceが途中で確定した未完了発話（位置だけ・色だけ等）。
   * 次の final と連結して再解釈する。作品にはまだ反映しない。
   */
  pendingUtterance: string | null;
  /** 全消去の確認待ち。期限はperformance.now()基準。ゲームタイマーは止めない。 */
  pendingClear: { until: number } | null;
  finalizeReason: FinalizeReason | null;
  result: GameResult | null;
  error: GameError | null;
};

/** 1つの確定発話の解釈結果。reducerが状態へ反映する。 */
export type Interpretation =
  | { kind: 'applied'; artwork: Artwork; message: string }
  | { kind: 'finish' }
  /** 全消去は確認を経てから実行する（状態機械がpendingClearを管理） */
  | { kind: 'confirm_clear' }
  | { kind: 'rejected'; message: string };

export interface GameDeps {
  interpret(artwork: Artwork, text: string): Interpretation;
  /** 確認後の全消去を実行する。 */
  clear(artwork: Artwork): Interpretation;
  score(stage: Stage, artwork: Artwork): ScoreResult;
}

export type GameAction =
  | { type: 'OPEN_CONFIG' }
  | { type: 'BEGIN'; sessionId: number; config: GameConfig; stage: Stage; inputMode?: InputMode }
  | { type: 'READY'; sessionId: number }
  | { type: 'BEGIN_OBSERVE'; sessionId: number; now: number }
  | { type: 'START'; sessionId: number }
  | { type: 'STARTED'; sessionId: number; now: number }
  | { type: 'PARTIAL'; sessionId: number; text: string }
  | { type: 'FINAL'; sessionId: number; segmentId: number; text: string; now: number }
  | { type: 'TICK'; now: number }
  | { type: 'CONFIRM_CLEAR'; sessionId: number; answer: boolean; now: number }
  | { type: 'REQUEST_FINISH'; sessionId: number; now: number }
  | { type: 'ENDED'; sessionId: number }
  | { type: 'FINALIZE_TIMEOUT'; sessionId: number }
  | { type: 'FAIL'; sessionId: number; error: GameError }
  | { type: 'ABORT' };
