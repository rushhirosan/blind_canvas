import { describe, expect, it } from 'vitest';
import { emptyArtwork } from '../src/domain/artwork';
import { parseCommand } from '../src/domain/commands/parser';
import { interpretUtterance } from '../src/features/game/interpreter';
import fixture from './fixtures/real-api-transcripts.json';

// 実APIが返した認識結果（末尾の句読点を含む）が、ゲームのパーサーで期待通りに扱われること。
describe('実API認識結果のパース（TASK-009）', () => {
  it.each(fixture.cases)('$voice: 「$spoken」→「$final」→ $expect', ({ final, expect: want }) => {
    const parsed = parseCommand(final);
    if (want === 'reject') {
      // 「順応に…」のような誤認識は推測で描画せず、再発話を促す
      expect(parsed).toMatchObject({ ok: false, code: 'unknown_command' });
      expect(interpretUtterance(emptyArtwork(), final)).toMatchObject({
        kind: 'rejected',
        message: '認識できませんでした。もう一度お願いします',
      });
      return;
    }
    expect(parsed.ok).toBe(true);
    const r = interpretUtterance(emptyArtwork(), final);
    expect(r.kind).toBe('applied');
    if (r.kind === 'applied') {
      const shape = r.artwork.shapes[0]!;
      const [, type, color, pos] = want.split(' ');
      expect([shape.type, shape.color]).toEqual([type, color]);
      const center = pos === 'center' ? { x: 0.5, y: 0.5 } : { x: 0.8, y: 0.2 };
      expect({ x: shape.x, y: shape.y }).toEqual(center);
    }
  });
});
