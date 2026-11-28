import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

// public/worklets/pcm-capture.js をそのまま読み込んで検証する（実際にブラウザへ配信されるコード）。
const source = readFileSync(new URL('../public/worklets/pcm-capture.js', import.meta.url), 'utf-8');

type Resampler = { process(input: Float32Array): Float32Array };
type Pcm = {
  Resampler: new (inputRate: number, outputRate?: number) => Resampler;
  floatToPcm16(samples: Float32Array): ArrayBuffer;
  mixToMono(channels: Float32Array[]): Float32Array;
  CHUNK_SAMPLES: number;
};
const load = (extra: Record<string, unknown> = {}): { pcm: Pcm; ctx: Record<string, unknown> } => {
  const ctx: Record<string, unknown> = { ...extra };
  ctx.globalThis = ctx;
  runInNewContext(source, ctx);
  return { pcm: ctx.__BlindCanvasPcm as Pcm, ctx };
};
const { pcm } = load();

const tone = (rate: number, freq: number, seconds: number, amp = 0.5): Float32Array =>
  Float32Array.from({ length: Math.round(rate * seconds) }, (_, i) => amp * Math.sin((2 * Math.PI * freq * i) / rate));

const concat = (parts: Float32Array[]): Float32Array => {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};

const rms = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);

describe('PCM変換: リサンプリング(44.1/48kHz→16kHz)', () => {
  it.each([[48000], [44100], [16000], [32000]])('%iHz: 出力は約16kHz分で、振幅と周波数が保たれる', (rate) => {
    const out = new pcm.Resampler(rate).process(tone(rate, 440, 1));
    expect(Math.abs(out.length - 16000)).toBeLessThanOrEqual(2);
    // 440Hzの正弦波の振幅(0.5)が保たれる（箱型フィルタの減衰は小さい）
    expect(rms(out)).toBeGreaterThan(0.33);
    expect(rms(out)).toBeLessThan(0.37);
    // 周波数: 440Hz の ゼロ交差回数は約880回/秒
    let crossings = 0;
    for (let i = 1; i < out.length; i++) if (out[i - 1]! < 0 !== out[i]! < 0) crossings++;
    expect(Math.abs(crossings - 880)).toBeLessThan(6);
  });

  it('16kHz入力はそのまま通す', () => {
    const input = tone(16000, 300, 0.1);
    const out = new pcm.Resampler(16000).process(input);
    expect(out.length).toBe(input.length);
    out.forEach((v, i) => expect(v).toBeCloseTo(input[i]!, 6));
  });

  it('48kHzは3サンプルの平均になる', () => {
    const out = new pcm.Resampler(48000).process(Float32Array.from([0.3, 0.6, 0.9, -0.3, -0.6, -0.9]));
    expect(out[0]).toBeCloseTo(0.6, 6);
    expect(out[1]).toBeCloseTo(-0.6, 6);
  });

  it.each([[48000, [128]], [44100, [128]], [44100, [100, 333, 7]], [48000, [1]], [44100, [441, 1000]]])(
    '%iHz: ブロック分割（%j）しても一括処理と同じ出力（位相・余剰サンプルをブロック間で保持）',
    (rate, sizes) => {
      const input = tone(rate, 523, 0.5);
      const whole = new pcm.Resampler(rate).process(input);
      const r = new pcm.Resampler(rate);
      const parts: Float32Array[] = [];
      for (let i = 0, k = 0; i < input.length; k++) {
        const size = sizes[k % sizes.length]!;
        parts.push(r.process(input.subarray(i, i + size)));
        i += size;
      }
      const split = concat(parts);
      expect(split.length).toBe(whole.length);
      split.forEach((v, i) => expect(v).toBeCloseTo(whole[i]!, 5));
    },
  );

  it('直流成分(定数)は変わらない', () => {
    const out = new pcm.Resampler(44100).process(new Float32Array(4410).fill(0.25));
    out.forEach((v) => expect(v).toBeCloseTo(0.25, 5));
  });
});

describe('PCM変換: signed 16-bit little-endian', () => {
  const ints = (b: ArrayBuffer) => Array.from(new Int16Array(b));
  const bytes = (b: ArrayBuffer) => Array.from(new Uint8Array(b));

  it('符号と値: 0, +1, -1', () => {
    expect(ints(pcm.floatToPcm16(Float32Array.from([0, 1, -1])))).toEqual([0, 32767, -32768]);
  });

  it('クリッピング: 範囲外は±フルスケールに丸める', () => {
    expect(ints(pcm.floatToPcm16(Float32Array.from([2, -3, 1.0001, -1.5])))).toEqual([32767, -32768, 32767, -32768]);
  });

  it('エンディアン: 0x1234 は 34 12 の順（little-endian）、負数は2の補数', () => {
    const v = 0x1234 / 32767;
    expect(bytes(pcm.floatToPcm16(Float32Array.from([v])))).toEqual([0x34, 0x12]);
    expect(bytes(pcm.floatToPcm16(Float32Array.from([-1])))).toEqual([0x00, 0x80]);
  });

  it('バイト数はサンプル数×2（100ms = 1600サンプル = 3200 bytes）', () => {
    expect(pcm.floatToPcm16(new Float32Array(pcm.CHUNK_SAMPLES)).byteLength).toBe(3200);
  });

  it('ステレオはモノラルに平均する', () => {
    const mono = pcm.mixToMono([Float32Array.from([1, 0]), Float32Array.from([0, 1])]);
    expect(Array.from(mono)).toEqual([0.5, 0.5]);
  });
});

describe('AudioWorkletProcessor（疑似環境）', () => {
  /** AudioWorkletGlobalScope を模して process() を駆動する。 */
  const setup = (sampleRate: number) => {
    const posted: Array<{ data: unknown }> = [];
    let Processor: (new () => { process(i: Float32Array[][]): boolean; port: { onmessage?: (e: { data: unknown }) => void } }) | undefined;
    class AudioWorkletProcessor {
      port = { postMessage: (data: unknown) => posted.push({ data }), onmessage: undefined as undefined | ((e: { data: unknown }) => void) };
    }
    load({
      sampleRate,
      AudioWorkletProcessor,
      registerProcessor: (_name: string, ctor: typeof Processor) => {
        Processor = ctor;
      },
    });
    return { processor: new Processor!(), posted };
  };

  it('128フレームのブロックを受け取り、3,200 bytes(100ms)ずつ送る', () => {
    const { processor, posted } = setup(48000);
    const input = tone(48000, 440, 1);
    for (let i = 0; i + 128 <= input.length; i += 128) processor.process([[input.subarray(i, i + 128)]]);
    const chunks = posted.map((p) => p.data as ArrayBuffer);
    expect(chunks.length).toBeGreaterThanOrEqual(9);
    for (const c of chunks) expect(c.byteLength).toBe(3200);
  });

  it('flush指示で端数を送り、flushedを通知する', () => {
    const { processor, posted } = setup(48000);
    processor.process([[tone(48000, 440, 0.01)]]); // 160サンプル→約53サンプル（100ms未満）
    expect(posted).toHaveLength(0);
    processor.port.onmessage?.({ data: { type: 'flush' } });
    expect(posted).toHaveLength(2);
    const tail = posted[0]!.data as ArrayBuffer;
    expect(tail.byteLength % 2).toBe(0);
    expect(tail.byteLength).toBeGreaterThan(0);
    expect(posted[1]!.data).toEqual({ type: 'flushed' });
  });

  it('入力がない場合も落ちずに処理を続ける', () => {
    const { processor, posted } = setup(44100);
    expect(processor.process([[]])).toBe(true);
    expect(processor.process([])).toBe(true);
    expect(posted).toHaveLength(0);
  });
});
