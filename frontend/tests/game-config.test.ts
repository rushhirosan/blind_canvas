import { describe, expect, it } from 'vitest';
import { createClassicConfig, isCustom, normalizeDrawSeconds } from '../src/features/game/config';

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

  it('プリセットの時間（Easy120/Normal60）のままならCustomではない', () => {
    expect(isCustom('easy', 120)).toBe(false);
    expect(isCustom('easy', 60)).toBe(true);
  });
});
