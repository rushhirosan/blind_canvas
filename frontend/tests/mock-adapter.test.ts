import { describe, expect, it } from 'vitest';
import { MockSpeechAdapter } from '../src/features/speech/mock';
import type { SpeechEvent } from '../src/features/speech/types';

const setup = () => {
  const adapter = new MockSpeechAdapter();
  const events: SpeechEvent[] = [];
  adapter.onEvent((e) => events.push(e));
  return { adapter, events };
};

describe('REQ-SP-001 MockSpeechAdapter', () => {
  it('prepare→ready、start→started、submitTextでfinal（segmentIdは単調増加）、stop→ended', async () => {
    const { adapter, events } = setup();
    await adapter.prepare();
    await adapter.start(60);
    expect(adapter.submitText('中央に赤い丸')).toBe(true);
    expect(adapter.submitText('中央に赤い丸')).toBe(true);
    await adapter.stop();
    expect(events).toEqual([
      { type: 'ready' },
      { type: 'started' },
      { type: 'final', segmentId: 1, text: '中央に赤い丸' },
      { type: 'final', segmentId: 2, text: '中央に赤い丸' },
      { type: 'ended' },
    ]);
  });

  it('start前・stop後の入力は受け付けない（期限後の音声は送らない相当）', async () => {
    const { adapter, events } = setup();
    expect(adapter.submitText('丸')).toBe(false);
    await adapter.prepare();
    await adapter.start(60);
    await adapter.stop();
    expect(adapter.submitText('丸')).toBe(false);
    expect(events.filter((e) => e.type === 'final')).toHaveLength(0);
  });

  it('prepare前のstartはエラーイベント、dispose後は購読が解除される', async () => {
    const { adapter, events } = setup();
    await adapter.start(60);
    expect(events[0]).toMatchObject({ type: 'error', code: 'INVALID_STATE' });
    adapter.dispose();
    await adapter.prepare();
    expect(events).toHaveLength(1);
  });

  it('onEventの戻り値で購読解除できる', async () => {
    const adapter = new MockSpeechAdapter();
    const events: SpeechEvent[] = [];
    const off = adapter.onEvent((e) => events.push(e));
    off();
    await adapter.prepare();
    expect(events).toEqual([]);
  });
});
