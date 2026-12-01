import { describe, expect, it } from 'vitest';
import { emptyArtwork, type Artwork } from '../src/domain/artwork';
import type { GameConfig, Stage } from '../src/domain/drawing/types';
import { defaultDeps } from '../src/features/game/deps';
import { CLEAR_CONFIRM_MS, createGameReducer, initialGameState } from '../src/features/game/reducer';
import type { GameAction, GameDeps, GameState } from '../src/features/game/types';

const stage: Stage = { id: 'st', title: 'テスト', difficulty: 'easy', shapes: [] };
const config: GameConfig = { mode: 'classic', stageId: 'st', observeSeconds: 0, drawSeconds: 60, custom: false };

/** 「丸」で図形追加、「完成」で終了、「全消去」で確認要求、それ以外は拒否するテスト用の解釈器。 */
const deps: GameDeps = {
  interpret: (artwork: Artwork, text: string) => {
    if (text === '完成') return { kind: 'finish' };
    if (text === '全消去') return { kind: 'confirm_clear' };
    if (text === '丸') {
      const shape = { id: `p${artwork.nextId}`, type: 'circle', color: 'red', x: 0.5, y: 0.5, w: 0.3, h: 0.3, rotation: 0 } as const;
      return {
        kind: 'applied',
        artwork: { ...artwork, shapes: [...artwork.shapes, shape], nextId: artwork.nextId + 1 },
        message: '追加しました',
      };
    }
    return { kind: 'rejected', message: '認識できませんでした' };
  },
  clear: (artwork: Artwork) => ({ kind: 'applied', artwork: { ...artwork, shapes: [] }, message: 'すべて消しました' }),
  score: (_s, artwork) => ({
    score: artwork.shapes.length,
    rawScore: artwork.shapes.length,
    breakdown: [],
    matched: [],
    missingTargetIds: [],
    extraPlayerIds: [],
    hints: [],
  }),
};
const reduce = createGameReducer(deps);
const run = (actions: GameAction[], from: GameState = initialGameState) => actions.reduce(reduce, from);

const T0 = 1000;
const toPlaying = (): GameState =>
  run([
    { type: 'OPEN_CONFIG' },
    { type: 'BEGIN', sessionId: 1, config, stage },
    { type: 'READY', sessionId: 1 },
    { type: 'START', sessionId: 1 },
    { type: 'STARTED', sessionId: 1, now: T0 },
  ]);
const final = (segmentId: number, text: string, now = T0 + 1000, sessionId = 1): GameAction => ({
  type: 'FINAL', sessionId, segmentId, text, now,
});

describe('状態遷移', () => {
  it('CONFIG→PREPARING→READY→STARTING→PLAYING と期限を設定する', () => {
    const s = toPlaying();
    expect(s.phase).toBe('PLAYING');
    expect(s.deadline).toBe(T0 + 60_000);
    expect(s.artwork.shapes).toHaveLength(0);
  });

  it('IDLEからBEGINできる（すぐ遊ぶ）', () => {
    const s = run([{ type: 'BEGIN', sessionId: 1, config, stage }]);
    expect(s.phase).toBe('PREPARING');
    expect(s.config?.stageId).toBe(stage.id);
  });

  it('Memoryは READY→OBSERVING→STARTING と進む', () => {
    const memoryConfig = { ...config, mode: 'memory' as const, observeSeconds: 15 };
    const observing = run([
      { type: 'OPEN_CONFIG' },
      { type: 'BEGIN', sessionId: 1, config: memoryConfig, stage },
      { type: 'READY', sessionId: 1 },
      { type: 'BEGIN_OBSERVE', sessionId: 1, now: T0 },
    ]);
    expect(observing.phase).toBe('OBSERVING');
    expect(observing.observeDeadline).toBe(T0 + 15_000);
    const starting = run([{ type: 'START', sessionId: 1 }], observing);
    expect(starting.phase).toBe('STARTING');
    expect(starting.observeDeadline).toBeNull();
  });

  it('Classicは READY から観察に入れない', () => {
    const s = run([
      { type: 'OPEN_CONFIG' },
      { type: 'BEGIN', sessionId: 1, config, stage },
      { type: 'READY', sessionId: 1 },
      { type: 'BEGIN_OBSERVE', sessionId: 1, now: T0 },
    ]);
    expect(s.phase).toBe('READY');
  });

  it('不正な順序の遷移は無視する（READY前のSTARTなど）', () => {
    const s = run([{ type: 'OPEN_CONFIG' }, { type: 'BEGIN', sessionId: 1, config, stage }, { type: 'START', sessionId: 1 }]);
    expect(s.phase).toBe('PREPARING');
  });
});

describe('REQ-GM-003 終了を一度だけ実行する', () => {
  it('AC-GM-003-01: 期限到来と終了操作が同時でもFINALIZINGは一度だけ', () => {
    const s = run([
      { type: 'TICK', now: T0 + 60_000 },
      { type: 'REQUEST_FINISH', sessionId: 1, now: T0 + 5000 },
      { type: 'TICK', now: T0 + 61_000 },
    ], toPlaying());
    expect(s.phase).toBe('FINALIZING');
    expect(s.finalizeReason).toBe('deadline'); // 最初の要因を保持
  });

  it('期限前のTICKでは遷移しない', () => {
    expect(run([{ type: 'TICK', now: T0 + 59_999 }], toPlaying()).phase).toBe('PLAYING');
  });

  it('期限後に届いたfinal（期限内の音声に対応）は受理するが、終了コマンドで終えたあとは無視する', () => {
    const afterDeadline = run([{ type: 'TICK', now: T0 + 60_000 }, final(1, '丸', T0 + 60_500)], toPlaying());
    expect(afterDeadline.artwork.shapes).toHaveLength(1);

    const byCommand = run([final(1, '完成'), final(2, '丸')], toPlaying());
    expect(byCommand.phase).toBe('FINALIZING');
    expect(byCommand.artwork.shapes).toHaveLength(0);
  });

  it('tick遅延中にfinalが期限後に届いても、先にFINALIZINGへ遷移して処理する', () => {
    const s = run([final(1, '丸', T0 + 61_000)], toPlaying());
    expect(s.phase).toBe('FINALIZING');
    expect(s.finalizeReason).toBe('deadline');
    expect(s.artwork.shapes).toHaveLength(1);
  });

  it('ENDEDで採点してRESULT、終了待ちタイムアウトは不完全として扱う', () => {
    const finalizing = run([final(1, '丸'), { type: 'REQUEST_FINISH', sessionId: 1, now: T0 + 5000 }], toPlaying());
    const ended = reduce(finalizing, { type: 'ENDED', sessionId: 1 });
    expect(ended.phase).toBe('RESULT');
    expect(ended.result).toMatchObject({
      incomplete: false,
      reason: 'button',
      score: { score: 1 },
      elapsedMs: 5000,
    });
    const timeout = reduce(finalizing, { type: 'FINALIZE_TIMEOUT', sessionId: 1 });
    expect(timeout.result).toMatchObject({ incomplete: true, reason: 'timeout', elapsedMs: 5000 });
  });

  it('PLAYING中はENDEDを無視する', () => {
    expect(reduce(toPlaying(), { type: 'ENDED', sessionId: 1 }).phase).toBe('PLAYING');
  });
});

describe('REQ-SP-003 確定結果のみ適用', () => {
  it('途中結果は表示のみで作品を変えない', () => {
    const s = run([{ type: 'PARTIAL', sessionId: 1, text: '中央に赤い' }], toPlaying());
    expect(s.partialText).toBe('中央に赤い');
    expect(s.artwork.shapes).toHaveLength(0);
  });

  it('AC-SP-003-01(状態機械側): 同一segmentIdのfinalは一度だけ適用、別segmentIdの同一文は適用', () => {
    const once = run([final(1, '丸'), final(1, '丸')], toPlaying());
    expect(once.artwork.shapes).toHaveLength(1);
    expect(run([final(1, '丸'), final(2, '丸')], toPlaying()).artwork.shapes).toHaveLength(2);
  });

  it('空文字は無視し、解釈できない発話は作品を変えずエラー通知する', () => {
    const empty = run([final(1, '  ')], toPlaying());
    expect(empty.transcripts).toEqual([]);
    const rejected = run([final(1, 'あいうえお')], toPlaying());
    expect(rejected.artwork.shapes).toHaveLength(0);
    expect(rejected.notice?.kind).toBe('error');
    expect(rejected.notice?.text).toContain('認識できませんでした');
    expect(rejected.transcripts).toHaveLength(1);
    expect(rejected.transcripts[0]).toMatchObject({
      text: 'あいうえお',
      status: 'rejected',
      detail: '認識できませんでした',
    });
    expect(rejected.transcripts[0]?.tip).toBeTruthy();
  });

  it('成功した発話は applied としてログに残る', () => {
    const s = run([final(1, '丸')], toPlaying());
    expect(s.transcripts).toEqual([
      { text: '丸', status: 'applied', detail: '追加しました' },
    ]);
  });
});

describe('途中確定断片の連結（AmiVoice VAD）', () => {
  const realReduce = createGameReducer(defaultDeps);
  const realRun = (actions: GameAction[], from: GameState = initialGameState) =>
    actions.reduce(realReduce, from);
  const realPlaying = (): GameState =>
    realRun([
      { type: 'OPEN_CONFIG' },
      { type: 'BEGIN', sessionId: 1, config, stage },
      { type: 'READY', sessionId: 1 },
      { type: 'START', sessionId: 1 },
      { type: 'STARTED', sessionId: 1, now: T0 },
    ]);

  it('位置→色→図形の途中確定を繋いで1命令として適用する', () => {
    const s = realRun(
      [final(1, '真ん中に'), final(2, '水色の'), final(3, '丸を描いて')],
      realPlaying(),
    );
    expect(s.pendingUtterance).toBeNull();
    expect(s.artwork.shapes).toHaveLength(1);
    expect(s.artwork.shapes[0]).toMatchObject({ type: 'circle', color: 'skyblue' });
    expect(s.notice?.kind).toBe('success');
    expect(s.transcripts.filter((t) => t.status === 'info')).toHaveLength(2);
    expect(s.transcripts.filter((t) => t.status === 'rejected')).toHaveLength(0);
  });

  it('断片のあとに完成など別命令が来たら断片を捨てて受理する', () => {
    const mid = realRun([final(1, '真ん中に')], realPlaying());
    expect(mid.pendingUtterance).toBe('真ん中に');
    const s = realRun([final(2, '完成')], mid);
    expect(s.pendingUtterance).toBeNull();
    expect(s.phase).toBe('FINALIZING');
    expect(s.finalizeReason).toBe('command');
  });

  it('辞書外の未知語は断片にせず拒否する', () => {
    const s = realRun([final(1, 'りんごを描いて')], realPlaying());
    expect(s.pendingUtterance).toBeNull();
    expect(s.notice?.kind).toBe('error');
    expect(s.transcripts[0]?.status).toBe('rejected');
  });

  it('完成文の色欠落は続き待ちにせず拒否する', () => {
    const s = realRun([final(1, '左に縦長の線があります。')], realPlaying());
    expect(s.pendingUtterance).toBeNull();
    expect(s.notice?.kind).toBe('error');
    expect(s.notice?.text).toMatch(/色を指定/);
    expect(s.transcripts[0]?.status).toBe('rejected');
  });

  it('四角の同音誤認識「資格」は受理する', () => {
    const s = realRun([final(1, '真ん中にベージュの資格を描いて')], realPlaying());
    expect(s.pendingUtterance).toBeNull();
    expect(s.artwork.shapes).toHaveLength(1);
    expect(s.artwork.shapes[0]).toMatchObject({ type: 'rectangle', color: 'beige' });
    expect(s.notice?.kind).toBe('success');
  });

  const voicePlaying = (): GameState =>
    realRun([
      { type: 'OPEN_CONFIG' },
      { type: 'BEGIN', sessionId: 1, config, stage, inputMode: 'voice' },
      { type: 'READY', sessionId: 1 },
      { type: 'START', sessionId: 1 },
      { type: 'STARTED', sessionId: 1, now: T0 },
    ]);

  it('音声: ストップワード前の「緑の丸の」は反映せず待つ', () => {
    const mid = realRun([final(1, '緑の丸の')], voicePlaying());
    expect(mid.pendingUtterance).toBe('緑の丸の');
    expect(mid.artwork.shapes).toHaveLength(0);
    expect(mid.notice?.kind).toBe('info');
  });

  it('音声: 待ち断片と続きを連結して名前付き相対を適用する', () => {
    const base = realRun([final(1, '下に緑の丸があります。')], voicePlaying());
    expect(base.artwork.shapes).toHaveLength(1);
    const mid = realRun([final(2, '緑の丸の')], base);
    expect(mid.pendingUtterance).toBe('緑の丸の');
    expect(mid.artwork.shapes).toHaveLength(1);
    const s = realRun([final(3, '上に黄色い丸があります。')], mid);
    expect(s.pendingUtterance).toBeNull();
    expect(s.artwork.shapes).toHaveLength(2);
    expect(s.artwork.shapes[1]).toMatchObject({ type: 'circle', color: 'yellow' });
    expect(s.artwork.shapes[1]!.y).toBeLessThan(s.artwork.shapes[0]!.y);
  });

  it('音声: 「あります」付きは即時反映する', () => {
    const s = realRun([final(1, '真ん中に赤い丸があります。')], voicePlaying());
    expect(s.pendingUtterance).toBeNull();
    expect(s.artwork.shapes).toHaveLength(1);
  });
});

describe('REQ-CM-004 全消去の確認', () => {
  const withShape = () => run([final(1, '丸'), final(2, '全消去', T0 + 2000)], toPlaying());

  it('全消去は確認待ちになり、確認前は作品を消さない', () => {
    const s = withShape();
    expect(s.pendingClear).toEqual({ until: T0 + 2000 + CLEAR_CONFIRM_MS });
    expect(s.artwork.shapes).toHaveLength(1);
  });

  it('AC-CM-004-01: 5秒経過すると全消去せず確認を解除する', () => {
    const s = reduce(withShape(), { type: 'TICK', now: T0 + 2000 + CLEAR_CONFIRM_MS });
    expect(s.pendingClear).toBeNull();
    expect(s.artwork.shapes).toHaveLength(1);
    expect(s.phase).toBe('PLAYING'); // ゲームタイマーは止めない
  });

  it('「はい」で全消去、「いいえ」で取り消し。確認中の他の発話は受理しない', () => {
    const yes = reduce(withShape(), final(3, 'はい', T0 + 3000));
    expect(yes.artwork.shapes).toHaveLength(0);
    expect(yes.pendingClear).toBeNull();

    const no = reduce(withShape(), final(3, 'いいえ', T0 + 3000));
    expect(no.artwork.shapes).toHaveLength(1);
    expect(no.pendingClear).toBeNull();

    const other = reduce(withShape(), final(3, '丸', T0 + 3000));
    expect(other.artwork.shapes).toHaveLength(1);
    expect(other.pendingClear).not.toBeNull();
  });

  it('画面ボタン(CONFIRM_CLEAR)でも回答でき、期限切れ後の「はい」では消えない', () => {
    const viaButton = reduce(withShape(), { type: 'CONFIRM_CLEAR', sessionId: 1, answer: true, now: T0 + 3000 });
    expect(viaButton.artwork.shapes).toHaveLength(0);
    const late = reduce(withShape(), final(3, 'はい', T0 + 2000 + CLEAR_CONFIRM_MS));
    expect(late.artwork.shapes).toHaveLength(1);
  });

  it('終了処理に入ると確認は破棄される', () => {
    const s = reduce(withShape(), { type: 'REQUEST_FINISH', sessionId: 1, now: T0 + 5000 });
    expect(s.pendingClear).toBeNull();
  });
});

describe('REQ-GM-004 セッション分離と失敗', () => {
  it('AC-GM-004-01: 新規セッション開始後に旧セッションのfinalが届いても作品は変化しない', () => {
    const next = run([
      { type: 'ABORT' },
      { type: 'BEGIN', sessionId: 2, config, stage },
      { type: 'READY', sessionId: 2 },
      { type: 'START', sessionId: 2 },
      { type: 'STARTED', sessionId: 2, now: T0 },
    ], toPlaying());
    const after = reduce(next, final(1, '丸', T0 + 1, 1));
    expect(after.artwork.shapes).toHaveLength(0);
    expect(after.transcripts).toEqual([]);
  });

  it('旧セッションのENDED/FAILも無視する', () => {
    const finalizing = run([{ type: 'REQUEST_FINISH', sessionId: 1, now: T0 + 5000 }], toPlaying());
    expect(reduce(finalizing, { type: 'ENDED', sessionId: 0 }).phase).toBe('FINALIZING');
    expect(
      reduce(finalizing, { type: 'FAIL', sessionId: 0, error: { kind: 'connection', message: 'x' } }).phase,
    ).toBe('FINALIZING');
  });

  it('FAILでERROR、設定起点のABORTはCONFIGへ戻りゲームデータを破棄する', () => {
    const err = reduce(toPlaying(), { type: 'FAIL', sessionId: 1, error: { kind: 'connection', message: '切断' } });
    expect(err.phase).toBe('ERROR');
    const back = reduce(run([final(1, '丸')], toPlaying()), { type: 'ABORT' });
    expect(back.phase).toBe('CONFIG');
    expect(back.artwork).toEqual(emptyArtwork());
    expect(back.stage).toBeNull();
  });

  it('すぐ遊ぶ起点のABORTはIDLE（ホーム）へ戻る', () => {
    const playing = run([
      { type: 'BEGIN', sessionId: 1, config, stage },
      { type: 'READY', sessionId: 1 },
      { type: 'START', sessionId: 1 },
      { type: 'STARTED', sessionId: 1, now: T0 },
    ]);
    expect(playing.returnTo).toBe('idle');
    const back = reduce(playing, { type: 'ABORT' });
    expect(back.phase).toBe('IDLE');
    expect(back.artwork).toEqual(emptyArtwork());
    expect(back.stage).toBeNull();
    expect(back.config).toBeNull();
  });

  it('すぐ遊ぶ起点の準備キャンセルもIDLEへ戻る', () => {
    const preparing = run([{ type: 'BEGIN', sessionId: 1, config, stage }]);
    expect(reduce(preparing, { type: 'ABORT' }).phase).toBe('IDLE');
  });
});
