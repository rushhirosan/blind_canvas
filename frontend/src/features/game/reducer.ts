import { emptyArtwork } from '../../domain/artwork';
import { parseConfirmation } from '../../domain/commands/parser';
import { coachRejectedCommand } from './coach';
import type {
  FinalizeReason,
  GameAction,
  GameDeps,
  GamePhase,
  GameState,
  TranscriptEntry,
} from './types';

const MAX_TRANSCRIPTS = 30;
/** 全消去の確認を待つ時間（REQ-CM-004）。 */
export const CLEAR_CONFIRM_MS = 5000;

const pushTranscript = (state: GameState, entry: TranscriptEntry): GameState => ({
  ...state,
  transcripts: [...state.transcripts, entry].slice(-MAX_TRANSCRIPTS),
});

export const initialGameState: GameState = {
  phase: 'IDLE',
  sessionId: 0,
  config: null,
  stage: null,
  inputMode: 'text',
  artwork: emptyArtwork(),
  deadline: null,
  partialText: '',
  transcripts: [],
  notice: null,
  appliedSegmentIds: [],
  pendingClear: null,
  finalizeReason: null,
  result: null,
  error: null,
};

export const isActivePhase = (phase: GamePhase): boolean =>
  phase === 'PREPARING' ||
  phase === 'READY' ||
  phase === 'STARTING' ||
  phase === 'PLAYING' ||
  phase === 'FINALIZING';

/** 設定画面へ戻る際にゲーム固有のデータを破棄する。 */
const toConfig = (state: GameState): GameState => ({
  ...initialGameState,
  phase: 'CONFIG',
  sessionId: state.sessionId,
});

/** PLAYING からだけ FINALIZING へ入る。二重に呼ばれても一度しか遷移しない（REQ-GM-003）。 */
function beginFinalizing(state: GameState, reason: FinalizeReason): GameState {
  if (state.phase !== 'PLAYING') return state;
  return { ...state, phase: 'FINALIZING', finalizeReason: reason, partialText: '', pendingClear: null };
}

/** 期限を過ぎていれば FINALIZING へ進め、全消去の確認が期限切れなら取り消す。 */
function syncDeadline(state: GameState, now: number): GameState {
  let next = state;
  if (next.pendingClear && now >= next.pendingClear.until) {
    next = {
      ...next,
      pendingClear: null,
      notice: { kind: 'info', text: '確認がなかったため、全消去をキャンセルしました' },
    };
  }
  if (next.phase === 'PLAYING' && next.deadline !== null && now >= next.deadline) {
    return beginFinalizing(next, 'deadline');
  }
  return next;
}

export function createGameReducer(deps: GameDeps) {
  const finishWithResult = (state: GameState, incomplete: boolean): GameState => {
    if (state.phase !== 'FINALIZING' || !state.stage) return state;
    return {
      ...state,
      phase: 'RESULT',
      partialText: '',
      result: {
        score: deps.score(state.stage, state.artwork),
        incomplete,
        reason: incomplete ? 'timeout' : (state.finalizeReason ?? 'button'),
      },
    };
  };

  /** 確認への回答。実行するのは「はい」のときだけ。 */
  const answerClear = (state: GameState, yes: boolean): GameState => {
    const cleared: GameState = { ...state, pendingClear: null };
    if (!yes) return { ...cleared, notice: { kind: 'info', text: '全消去をキャンセルしました' } };
    const outcome = deps.clear(cleared.artwork);
    return outcome.kind === 'applied'
      ? { ...cleared, artwork: outcome.artwork, notice: { kind: 'success', text: outcome.message } }
      : { ...cleared, notice: { kind: 'error', text: outcome.kind === 'rejected' ? outcome.message : '全消去できませんでした' } };
  };

  return function gameReducer(state: GameState, action: GameAction): GameState {
    switch (action.type) {
      case 'OPEN_CONFIG':
        return state.phase === 'IDLE' || state.phase === 'RESULT' || state.phase === 'ERROR'
          ? toConfig(state)
          : state;

      case 'BEGIN':
        if (state.phase !== 'CONFIG') return state;
        return {
          ...initialGameState,
          phase: 'PREPARING',
          sessionId: action.sessionId,
          config: action.config,
          stage: action.stage,
          inputMode: action.inputMode ?? 'text',
        };

      case 'READY':
        return state.sessionId === action.sessionId && state.phase === 'PREPARING'
          ? { ...state, phase: 'READY' }
          : state;

      case 'START':
        return state.sessionId === action.sessionId && state.phase === 'READY'
          ? { ...state, phase: 'STARTING' }
          : state;

      case 'STARTED':
        if (state.sessionId !== action.sessionId || state.phase !== 'STARTING' || !state.config) {
          return state;
        }
        return {
          ...state,
          phase: 'PLAYING',
          deadline: action.now + state.config.drawSeconds * 1000,
          notice: { kind: 'info', text: '描画開始。声で図形を指示してください' },
        };

      case 'PARTIAL':
        // 途中結果は表示専用。作品は変更しない（REQ-SP-003）。
        if (
          state.sessionId !== action.sessionId ||
          (state.phase !== 'PLAYING' && state.phase !== 'FINALIZING')
        ) {
          return state;
        }
        return { ...state, partialText: action.text };

      case 'FINAL': {
        if (state.sessionId !== action.sessionId) return state; // 旧セッション（REQ-GM-004）
        const synced = syncDeadline(state, action.now);
        if (synced.phase !== 'PLAYING' && synced.phase !== 'FINALIZING') return synced;
        // 同一segmentIdは一度だけ適用、終了命令の後に届いた命令は無視（GAME.md 11）。
        if (synced.appliedSegmentIds.includes(action.segmentId)) return synced;
        if (synced.phase === 'FINALIZING' && synced.finalizeReason === 'command') return synced;
        const text = action.text.trim();
        const base: GameState = {
          ...synced,
          partialText: '',
          appliedSegmentIds: [...synced.appliedSegmentIds, action.segmentId],
        };
        if (text === '') return base; // 空文字は無視
        // 全消去の確認中は「はい」「いいえ」だけを受理する。
        if (base.pendingClear) {
          const answer = parseConfirmation(text);
          if (answer === null) {
            const detail = '全部消しますか？ 「はい」か「いいえ」で答えてください';
            return {
              ...pushTranscript(base, { text, status: 'info', detail }),
              notice: { kind: 'info', text: detail },
            };
          }
          const cleared = answerClear(base, answer === 'yes');
          return pushTranscript(cleared, {
            text,
            status: 'info',
            detail: answer === 'yes' ? '全消去を実行' : '全消去をキャンセル',
          });
        }
        const outcome = deps.interpret(base.artwork, text);
        if (outcome.kind === 'confirm_clear') {
          if (base.phase !== 'PLAYING') return base; // 終了待ち中は新たな確認を始めない
          const detail = '全部消しますか？ 「はい」か「いいえ」で答えてください';
          return {
            ...pushTranscript(base, { text, status: 'confirm', detail }),
            pendingClear: { until: action.now + CLEAR_CONFIRM_MS },
            notice: { kind: 'info', text: detail },
          };
        }
        if (outcome.kind === 'applied') {
          return {
            ...pushTranscript(base, { text, status: 'applied', detail: outcome.message }),
            artwork: outcome.artwork,
            notice: { kind: 'success', text: outcome.message },
          };
        }
        if (outcome.kind === 'finish') {
          if (base.phase === 'PLAYING') {
            return {
              ...beginFinalizing(
                pushTranscript(base, { text, status: 'finish', detail: '終了コマンド' }),
                'command',
              ),
              notice: { kind: 'info', text: '終了します。最後の認識結果を待っています' },
            };
          }
          return base;
        }
        const tip = coachRejectedCommand(text, outcome.message);
        const noticeText = `${outcome.message} — ${tip}`;
        return {
          ...pushTranscript(base, { text, status: 'rejected', detail: outcome.message, tip }),
          notice: { kind: 'error', text: noticeText },
        };
      }

      case 'TICK':
        return syncDeadline(state, action.now);

      case 'CONFIRM_CLEAR': {
        if (state.sessionId !== action.sessionId) return state;
        const synced = syncDeadline(state, action.now);
        return synced.pendingClear ? answerClear(synced, action.answer) : synced;
      }

      case 'REQUEST_FINISH':
        return state.sessionId === action.sessionId ? beginFinalizing(state, 'button') : state;

      case 'ENDED':
        return state.sessionId === action.sessionId ? finishWithResult(state, false) : state;

      case 'FINALIZE_TIMEOUT':
        return state.sessionId === action.sessionId ? finishWithResult(state, true) : state;

      case 'FAIL':
        if (state.sessionId !== action.sessionId || !isActivePhase(state.phase)) return state;
        return { ...state, phase: 'ERROR', error: action.error, partialText: '' };

      case 'ABORT':
        return isActivePhase(state.phase) || state.phase === 'ERROR' || state.phase === 'RESULT'
          ? toConfig(state)
          : state;
    }
  };
}
