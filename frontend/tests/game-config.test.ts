import { describe, expect, it } from 'vitest';
import {
  createClassicConfig,
  createGameConfig,
  isCustom,
  modeNeedsObserve,
  normalizeDrawSeconds,
  normalizeObserveSeconds,
  playVisibility,
} from '../src/features/game/config';

describe('REQ-GM-002 時間設定', () => {
  it('AC-GM-002-01: Normalの60秒を75秒に変更するとCustomになり、難易度は保持される', () => {
    expect(isCustom('normal', 60)).toBe(false);
    expect(isCustom('normal', 75)).toBe(true);
    const config = createClassicConfig('normal', 75, 'house-01');
    expect(config).toMatchObject({ mode: 'classic', drawSeconds: 75, custom: true });
  });

  it('描画時間は30〜180秒・15秒刻みに丸める', () => {
    expect(normalizeDrawSeconds(10)).toBe(30);
    expect(normalizeDrawSeconds(200)).toBe(180);
    expect(normalizeDrawSeconds(67)).toBe(60);
    expect(normalizeDrawSeconds(68)).toBe(75);
  });

  it('観察時間は5〜60秒・5秒刻みに丸める', () => {
    expect(normalizeObserveSeconds(3)).toBe(5);
    expect(normalizeObserveSeconds(70)).toBe(60);
    expect(normalizeObserveSeconds(12)).toBe(10);
    expect(normalizeObserveSeconds(13)).toBe(15);
  });

  it('プリセットの時間（Easy120/Normal60）のままならCustomではない', () => {
    expect(isCustom('easy', 120)).toBe(false);
    expect(isCustom('easy', 60)).toBe(true);
  });

  it('Memoryで観察時間だけ変えるとCustom', () => {
    expect(isCustom('normal', 60, { mode: 'memory', observeSeconds: 15 })).toBe(false);
    expect(isCustom('normal', 60, { mode: 'memory', observeSeconds: 20 })).toBe(true);
  });
});

describe('REQ-GM-001 モード表示制御', () => {
  it('観察が必要なのは Memory / Full Blind のみ', () => {
    expect(modeNeedsObserve('practice')).toBe(false);
    expect(modeNeedsObserve('classic')).toBe(false);
    expect(modeNeedsObserve('memory')).toBe(true);
    expect(modeNeedsObserve('full-blind')).toBe(true);
  });

  it('描画中の表示規則', () => {
    expect(playVisibility('practice')).toEqual({ showTarget: true, showArtwork: true });
    expect(playVisibility('classic')).toEqual({ showTarget: true, showArtwork: false });
    expect(playVisibility('memory')).toEqual({ showTarget: false, showArtwork: true });
    expect(playVisibility('full-blind')).toEqual({ showTarget: false, showArtwork: false });
  });

  it('createGameConfig は Memory に観察時間を入れる', () => {
    const config = createGameConfig('memory', 'normal', 60, 'robot-01');
    expect(config).toMatchObject({
      mode: 'memory',
      observeSeconds: 15,
      drawSeconds: 60,
      custom: false,
    });
  });

  it('Classic の観察時間は 0', () => {
    expect(createClassicConfig('normal', 60, 'robot-01').observeSeconds).toBe(0);
  });
});
