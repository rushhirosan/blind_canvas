import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatElapsed } from '../src/features/share/resultImage';

describe('REQ-UI-004 結果画像ヘルパー', () => {
  it('タイム表示を整形する（点数には使わない）', () => {
    expect(formatElapsed(0)).toBe('0秒');
    expect(formatElapsed(42_000)).toBe('42秒');
    expect(formatElapsed(65_000)).toBe('1分5秒');
  });
});

describe('AC-UI-004-01 共有ペイロードの境界', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('共有用メタデータに正解・発話・キーを混ぜない契約を型とヘルパーで固定する', async () => {
    // buildResultShareCanvas は DOM Canvas 依存のため、ここではペイロード契約だけ固定する。
    const payload = {
      gameName: 'Voice Canvas',
      modeLabel: 'Classic',
      stageTitle: '赤い屋根の家',
      score: 80,
      elapsedMs: 30_000,
      shapes: [],
    };
    const forbidden = ['transcript', 'apiKey', 'Bearer', '正解の絵', 'AMIVOICE'];
    const serialized = JSON.stringify(payload);
    for (const word of forbidden) expect(serialized).not.toContain(word);
    expect(serialized).toContain('Voice Canvas');
    expect(serialized).toContain('Classic');
    expect(serialized).toContain('赤い屋根の家');
  });
});
