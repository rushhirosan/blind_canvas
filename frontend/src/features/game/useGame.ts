import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import type { GameConfig, Stage } from '../../domain/drawing/types';
import { createSpeechAdapter, type InputMode } from '../speech/factory';
import { MockSpeechAdapter } from '../speech/mock';
import type { SpeechAdapter, SpeechEvent } from '../speech/types';
import { createGameReducer, initialGameState } from './reducer';
import type { ErrorKind, GameDeps, GameError } from './types';

/** 終了後に最終認識結果を待つ最大時間（REQ-SP-004）。 */
export const FINALIZE_TIMEOUT_MS = 5000;
/** 準備（接続確認）のタイムアウト（GAME.md 11）。 */
export const PREPARE_TIMEOUT_MS = 10000;
const TICK_INTERVAL_MS = 250;

const toGameError = (e: unknown): GameError => ({
  kind: 'unknown',
  message: e instanceof Error ? e.message : '予期しないエラーが発生しました',
});

/** 音声アダプターのエラーイベントをUI向けの分類にする。メッセージはアプリが生成した安全な文言のみ。 */
export function errorFromEvent(event: Extract<SpeechEvent, { type: 'error' }>): GameError {
  const kind: ErrorKind =
    event.code === 'MIC_DENIED'
      ? 'mic_denied'
      : event.code === 'MIC_UNSUPPORTED' || event.code === 'MIC_ENDED'
        ? 'mic_unsupported'
        : /^(UPSTREAM_|BUDGET_|RATE_|CAPACITY|PROVIDER_)/.test(event.code)
          ? 'api'
          : 'connection';
  return { kind, message: event.message };
}

/**
 * ゲームの状態機械とタイマー・音声アダプターを接続するフック。
 * アダプターはゲームごとに作り直し、結果・エラー・中断時に必ず dispose する。
 */
export function useGame(deps: GameDeps, createAdapter: (mode: InputMode) => SpeechAdapter = createSpeechAdapter) {
  const reducer = useMemo(() => createGameReducer(deps), [deps]);
  const [state, dispatch] = useReducer(reducer, initialGameState);
  const adapterRef = useRef<SpeechAdapter | null>(null);
  const sessionCounter = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  const releaseAdapter = useCallback(() => {
    adapterRef.current?.dispose();
    adapterRef.current = null;
  }, []);

  const begin = useCallback(
    (config: GameConfig, stage: Stage, inputMode: InputMode = 'text') => {
      releaseAdapter();
      sessionCounter.current += 1;
      const sessionId = sessionCounter.current;
      const adapter = createAdapter(inputMode);
      adapterRef.current = adapter;
      dispatch({ type: 'BEGIN', sessionId, config, stage, inputMode });

      adapter.onEvent((event: SpeechEvent) => {
        switch (event.type) {
          case 'ready':
            dispatch({ type: 'READY', sessionId });
            break;
          case 'started':
            dispatch({ type: 'STARTED', sessionId, now: performance.now() });
            break;
          case 'partial':
            dispatch({ type: 'PARTIAL', sessionId, text: event.text });
            break;
          case 'final':
            dispatch({
              type: 'FINAL',
              sessionId,
              segmentId: event.segmentId,
              text: event.text,
              now: performance.now(),
            });
            break;
          case 'ended':
            dispatch({ type: 'ENDED', sessionId });
            break;
          case 'error':
            // サーバ・アダプターが生成した定型メッセージのみ表示する（上流の生のエラー本文は届かない）。
            dispatch({ type: 'FAIL', sessionId, error: errorFromEvent(event) });
            break;
        }
      });
      adapter.prepare().catch((e: unknown) => dispatch({ type: 'FAIL', sessionId, error: toGameError(e) }));
    },
    [createAdapter, releaseAdapter],
  );

  /** Memory / Full Blind: READY から観察フェーズへ（録音はまだ開始しない）。 */
  const beginObserve = useCallback(() => {
    const current = stateRef.current;
    if (current.phase !== 'READY') return;
    dispatch({ type: 'BEGIN_OBSERVE', sessionId: current.sessionId, now: performance.now() });
  }, []);

  const start = useCallback(() => {
    const current = stateRef.current;
    if ((current.phase !== 'READY' && current.phase !== 'OBSERVING') || !current.config) return;
    dispatch({ type: 'START', sessionId: current.sessionId });
    adapterRef.current
      ?.start(current.config.drawSeconds)
      .catch((e: unknown) => dispatch({ type: 'FAIL', sessionId: current.sessionId, error: toGameError(e) }));
  }, []);

  const requestFinish = useCallback(() => {
    dispatch({
      type: 'REQUEST_FINISH',
      sessionId: stateRef.current.sessionId,
      now: performance.now(),
    });
  }, []);

  const abort = useCallback(() => {
    releaseAdapter();
    dispatch({ type: 'ABORT' });
  }, [releaseAdapter]);

  /** 全消去の確認を画面ボタンで回答する。 */
  const confirmClear = useCallback((answer: boolean) => {
    dispatch({ type: 'CONFIRM_CLEAR', sessionId: stateRef.current.sessionId, answer, now: performance.now() });
  }, []);

  const openConfig = useCallback(() => dispatch({ type: 'OPEN_CONFIG' }), []);

  /** mockモードのテキスト入力。送信できたら true。 */
  const submitText = useCallback((text: string): boolean => {
    const adapter = adapterRef.current;
    return adapter instanceof MockSpeechAdapter ? adapter.submitText(text) : false;
  }, []);

  const { phase, sessionId } = state;

  // 準備のタイムアウト
  useEffect(() => {
    if (phase !== 'PREPARING') return;
    const id = window.setTimeout(
      () =>
        dispatch({
          type: 'FAIL',
          sessionId,
          error: { kind: 'connection', message: '音声認識への接続がタイムアウトしました' },
        }),
      PREPARE_TIMEOUT_MS,
    );
    return () => window.clearTimeout(id);
  }, [phase, sessionId]);

  // 観察期限: 終了したら録音・描画を開始（観察中は送信しない）。
  useEffect(() => {
    if (phase !== 'OBSERVING') return;
    const tick = () => {
      const current = stateRef.current;
      if (
        current.phase === 'OBSERVING' &&
        current.observeDeadline !== null &&
        performance.now() >= current.observeDeadline
      ) {
        start();
      }
    };
    const id = window.setInterval(tick, TICK_INTERVAL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [phase, sessionId, start]);

  // 描画期限の監視。期限は performance.now() 基準なのでバックグラウンドでも伸びない。
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const tick = () => dispatch({ type: 'TICK', now: performance.now() });
    const id = window.setInterval(tick, TICK_INTERVAL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [phase, sessionId]);

  // 終了処理: 音声を止め、最終認識を最大5秒待つ。FINALIZINGへは一度しか入らない。
  useEffect(() => {
    if (phase !== 'FINALIZING') return;
    const adapter = adapterRef.current;
    adapter?.stop().catch((e: unknown) => dispatch({ type: 'FAIL', sessionId, error: toGameError(e) }));
    const id = window.setTimeout(() => dispatch({ type: 'FINALIZE_TIMEOUT', sessionId }), FINALIZE_TIMEOUT_MS);
    return () => window.clearTimeout(id);
  }, [phase, sessionId]);

  // 結果・エラー・設定へ戻ったらアダプター（マイク・接続）を解放する。
  useEffect(() => {
    if (phase === 'RESULT' || phase === 'ERROR' || phase === 'CONFIG' || phase === 'IDLE') {
      releaseAdapter();
    }
  }, [phase, releaseAdapter]);

  useEffect(() => releaseAdapter, [releaseAdapter]);

  return { state, begin, start, beginObserve, requestFinish, abort, openConfig, submitText, confirmClear };
}
