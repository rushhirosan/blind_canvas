import { describe, expect, it } from 'vitest';
import { COLORS, PALETTE, type Shape } from '../src/domain/drawing/types';
import type { SpeechAdapter, SpeechEvent } from '../src/features/speech/types';

describe('REQ-DR-001 描画モデルの型', () => {
  it('パレットは13色すべてを #RRGGBB で定義する', () => {
    expect(COLORS).toHaveLength(13);
    for (const color of COLORS) {
      expect(PALETTE[color]).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it('Shape は正規化座標で表現できる', () => {
    const shape: Shape = {
      id: 's1',
      type: 'circle',
      color: 'red',
      x: 0.5,
      y: 0.5,
      w: 0.3,
      h: 0.3,
      rotation: 0,
    };
    expect(shape.w).toBe(shape.h);
  });
});

describe('REQ-SP-001 音声アダプターのインターフェース', () => {
  it('最小の実装が SpeechAdapter を満たし、購読解除できる', async () => {
    const handlers = new Set<(e: SpeechEvent) => void>();
    const adapter: SpeechAdapter = {
      prepare: async () => {
        handlers.forEach((h) => h({ type: 'ready' }));
      },
      start: async () => {},
      stop: async () => {},
      dispose: () => handlers.clear(),
      onEvent: (handler) => {
        handlers.add(handler);
        return () => handlers.delete(handler);
      },
    };
    const received: SpeechEvent[] = [];
    const off = adapter.onEvent((e) => received.push(e));
    await adapter.prepare();
    off();
    await adapter.prepare();
    expect(received).toEqual([{ type: 'ready' }]);
  });
});
