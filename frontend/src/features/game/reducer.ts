import { emptyArtwork } from '../../domain/artwork';
import { parseConfirmation } from '../../domain/commands/parser';
import { modeNeedsObserve } from './config';
import { coachRejectedCommand, isHoldableIncomplete, shouldAwaitStopWord } from './coach';
import type {
  FinalizeReason,
  GameAction,
  GameDeps,
  GamePhase,
  GameState,
  Interpretation,
  TranscriptEntry,
} from './types';

const MAX_TRANSCRIPTS = 30;
/** 全消去の確認を待つ時間（REQ-CM-004）。 */
export const CLEAR_CONFIRM_MS = 5000;
/** 途中確定断片の連結上限（これ超えたら破棄して拒否）。 */
const MAX_PENDING_UTTERANCE = 40;

const pushTranscript = (state: GameState, entry: TranscriptEntry): GameState => ({
  ...state,
  transcripts: [...state.transcripts, entry].slice(-MAX_TRANSCRIPTS),
});

export const initialGameState: GameState = {
  phase: 'IDLE',
  sessionId: 0,
  returnTo: 'idle',
  config: null,
  stage: null,
  inputMode: 'text',
  artwork: emptyArtwork(),
  deadline: null,
  observeDeadline: null,
  startedAt: null,
  endedAt: null,
  partialText: '',
  transcripts: [],
  notice: null,
  appliedSegmentIds: [],
  pendingUtterance: null,
  pendingClear: null,
  finalizeReason: null,
  result: null,
  error: null,
};

export const isActivePhase = (phase: GamePhase): boolean =>
  phase === 'PREPARING' ||
  phase === 'READY' ||
  phase === 'OBSERVING' ||
  phase === 'STARTING' ||
  phase === 'PLAYING' ||
  phase === 'FINALIZING';

/** 設定画面へ戻る際にゲーム固有のデータを破棄する。 */
const toConfig = (state: GameState): GameState => ({
  ...initialGameState,
  phase: 'CONFIG',
  sessionId: state.sessionId,
});

/** ホームへ戻る際にゲーム固有のデータを破棄する。 */
const toIdle = (state: GameState): GameState => ({
  ...initialGameState,
  sessionId: state.sessionId,
});

/** 中断・結果の戻り先（すぐ遊ぶはホーム、設定経由は設定）。 */
const leaveToOrigin = (state: GameState): GameState =>
  state.returnTo === 'idle' ? toIdle(state) : toConfig(state);

/** PLAYING からだけ FINALIZING へ入る。二重に呼ばれても一度しか遷移しない（REQ-GM-003）。 */
function beginFinalizing(state: GameState, reason: FinalizeReason, now: number): GameState {
  if (state.phase !== 'PLAYING') return state;
  return {
    ...state,
    phase: 'FINALIZING',
    finalizeReason: reason,
    endedAt: now,
    partialText: '',
    pendingUtterance: null,
    pendingClear: null,
  };
}

/** 描画開始〜終了操作の経過(ms)。点数には使わない。 */
export function computeElapsedMs(state: GameState): number {
  if (state.startedAt != null && state.endedAt != null) {
    return Math.max(0, Math.round(state.endedAt - state.startedAt));
  }
  return (state.config?.drawSeconds ?? 0) * 1000;
}

/** 未完了断片を保持し、拒否ログではなく続き待ちにする。 */
function holdIncomplete(state: GameState, text: string): GameState {
  const detail = `続きを話してください（いま: ${text}）`;
  return {
    ...pushTranscript(state, { text, status: 'info', detail }),
    pendingUtterance: text,
    notice: { kind: 'info', text: detail },
  };
}

/** final 1件を解釈結果に応じて状態へ反映する（断片連結後の共通処理）。 */
function applyInterpretation(
  state: GameState,
  text: string,
  outcome: Interpretation,
  now: number,
): GameState {
  if (outcome.kind === 'confirm_clear') {
    if (state.phase !== 'PLAYING') return { ...state, pendingUtterance: null };
    const detail = '全部消しますか？ 「はい」か「いいえ」で答えてください';
    return {
      ...pushTranscript(
        { ...state, pendingUtterance: null },
        { text, status: 'confirm', detail },
      ),
      pendingClear: { until: now + CLEAR_CONFIRM_MS },
      notice: { kind: 'info', text: detail },
    };
  }
  if (outcome.kind === 'applied') {
    return {
      ...pushTranscript(
        { ...state, pendingUtterance: null },
        { text, status: 'applied', detail: outcome.message },
      ),
      artwork: outcome.artwork,
      notice: { kind: 'success', text: outcome.message },
    };
  }
  if (outcome.kind === 'finish') {
    const cleared = { ...state, pendingUtterance: null };
    if (cleared.phase === 'PLAYING') {
      return {
        ...beginFinalizing(
          pushTranscript(cleared, { text, status: 'finish', detail: '終了コマンド' }),
          'command',
          now,
        ),
        notice: { kind: 'info', text: '終了します。最後の認識結果を待っています' },
      };
    }
    return cleared;
  }
  // rejected（完成文の色/図形欠落は hold せず通常拒否）
  if (isHoldableIncomplete(outcome.message, text) && text.length <= MAX_PENDING_UTTERANCE) {
    return holdIncomplete(state, text);
  }
  const tip = coachRejectedCommand(text, outcome.message);
  const noticeText = `${outcome.message} — ${tip}`;
  return {
    ...pushTranscript(
      { ...state, pendingUtterance: null },
      { text, status: 'rejected', detail: outcome.message, tip },
    ),
    notice: { kind: 'error', text: noticeText },
  };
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
    return beginFinalizing(next, 'deadline', now);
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
        elapsedMs: computeElapsedMs(state),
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
        // Homeの「すぐ遊ぶ」は IDLE、設定は CONFIG、エラー再試行は ERROR から。
        if (state.phase !== 'CONFIG' && state.phase !== 'IDLE' && state.phase !== 'ERROR') {
          return state;
        }
        return {
          ...initialGameState,
          phase: 'PREPARING',
          sessionId: action.sessionId,
          // すぐ遊ぶだけホームへ戻す。設定・エラー再試行は設定へ。
          returnTo: state.phase === 'IDLE' ? 'idle' : 'config',
          config: action.config,
          stage: action.stage,
          inputMode: action.inputMode ?? 'text',
        };

      case 'READY':
        return state.sessionId === action.sessionId && state.phase === 'PREPARING'
          ? { ...state, phase: 'READY' }
          : state;

      case 'BEGIN_OBSERVE':
        if (
          state.sessionId !== action.sessionId ||
          state.phase !== 'READY' ||
          !state.config ||
          !modeNeedsObserve(state.config.mode)
        ) {
          return state;
        }
        return {
          ...state,
          phase: 'OBSERVING',
          observeDeadline: action.now + state.config.observeSeconds * 1000,
          notice: { kind: 'info', text: '図形・色・大きさ・位置を覚えてください' },
        };

      case 'START':
        // Classic/Practice は READY から、Memory系は観察終了後（OBSERVING）から描画へ。
        if (
          state.sessionId !== action.sessionId ||
          (state.phase !== 'READY' && state.phase !== 'OBSERVING')
        ) {
          return state;
        }
        return { ...state, phase: 'STARTING', observeDeadline: null };

      case 'STARTED':
        if (state.sessionId !== action.sessionId || state.phase !== 'STARTING' || !state.config) {
          return state;
        }
        return {
          ...state,
          phase: 'PLAYING',
          startedAt: action.now,
          endedAt: null,
          observeDeadline: null,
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
        // AmiVoiceの途中確定対策: 未完了断片があれば連結して再解釈（REQ-SP-003 の final のみ適用は維持）。
        // 音声モードは「書いて／あります」等のストップワードまで成功でも待つ（誤反映防止）。
        const pending = base.pendingUtterance;
        const combined = pending ? `${pending}${text}` : text;
        const combinedOutcome = deps.interpret(base.artwork, combined);
        if (combinedOutcome.kind !== 'rejected') {
          if (shouldAwaitStopWord(base.inputMode, combined, combinedOutcome)) {
            return holdIncomplete(base, combined);
          }
          return applyInterpretation(base, combined, combinedOutcome, action.now);
        }
        if (pending) {
          // 連結では解けない → 新発話単独を試す（断片を捨てて「完成」等へ切り替え）
          const alone = deps.interpret(base.artwork, text);
          if (alone.kind !== 'rejected') {
            if (shouldAwaitStopWord(base.inputMode, text, alone)) {
              return holdIncomplete(base, text);
            }
            return applyInterpretation(base, text, alone, action.now);
          }
          if (
            isHoldableIncomplete(combinedOutcome.message, combined) &&
            combined.length <= MAX_PENDING_UTTERANCE
          ) {
            return holdIncomplete(base, combined);
          }
          if (isHoldableIncomplete(alone.message, text) && text.length <= MAX_PENDING_UTTERANCE) {
            return holdIncomplete(base, text);
          }
          // どちらも不完全でなければ連結文を拒否表示
          return applyInterpretation(base, combined, combinedOutcome, action.now);
        }
        return applyInterpretation(base, text, combinedOutcome, action.now);
      }

      case 'TICK':
        return syncDeadline(state, action.now);

      case 'CONFIRM_CLEAR': {
        if (state.sessionId !== action.sessionId) return state;
        const synced = syncDeadline(state, action.now);
        return synced.pendingClear ? answerClear(synced, action.answer) : synced;
      }

      case 'REQUEST_FINISH':
        return state.sessionId === action.sessionId
          ? beginFinalizing(state, 'button', action.now)
          : state;

      case 'ENDED':
        return state.sessionId === action.sessionId ? finishWithResult(state, false) : state;

      case 'FINALIZE_TIMEOUT':
        return state.sessionId === action.sessionId ? finishWithResult(state, true) : state;

      case 'FAIL':
        if (state.sessionId !== action.sessionId || !isActivePhase(state.phase)) return state;
        return { ...state, phase: 'ERROR', error: action.error, partialText: '' };

      case 'ABORT':
        // 設定の「戻る」はホーム。中断・結果は開始元へ（すぐ遊ぶ→ホーム、設定→設定）。
        if (state.phase === 'CONFIG') {
          return toIdle(state);
        }
        return isActivePhase(state.phase) || state.phase === 'ERROR' || state.phase === 'RESULT'
          ? leaveToOrigin(state)
          : state;
    }
  };
}
