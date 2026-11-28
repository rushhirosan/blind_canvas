// AudioWorklet: マイク入力を 16kHz / mono / signed 16-bit little-endian のヘッダなしPCMへ変換する。
// 実際の AudioContext のサンプリングレート（worklet の `sampleRate`）から変換する。
// getUserMedia のサンプルレート指定だけで16kHzになったとは仮定しない（SPEECH.md 10.2）。
// リサンプリングの位相・余剰サンプルはブロック間で保持する。
// 音声はディスク・localStorage に保存しない。メモリ上で100msごとにメインスレッドへ渡すだけ。

const TARGET_RATE = 16000;
const CHUNK_SAMPLES = 1600; // 100ms = 1600サンプル = 3200 bytes

/** 区間平均（箱型フィルタ）によるストリーミング・リサンプラー。ブロック分割に依存しない。 */
class Resampler {
  constructor(inputRate, outputRate = TARGET_RATE) {
    this.step = inputRate / outputRate; // 出力1サンプルあたりの入力サンプル数
    this.buffer = [];
    this.pos = 0; // buffer 先頭を0とした、次の出力窓の開始位置（小数）
  }

  /** Float32Array を受け取り、変換済みの Float32Array を返す。未確定の端数は次回へ持ち越す。 */
  process(input) {
    for (let i = 0; i < input.length; i++) this.buffer.push(input[i]);
    const out = [];
    for (;;) {
      const end = this.pos + this.step;
      const last = Math.ceil(end - 1e-9);
      if (last > this.buffer.length) break;
      let sum = 0;
      for (let i = Math.floor(this.pos + 1e-9); i < last; i++) {
        const overlap = Math.min(i + 1, end) - Math.max(i, this.pos);
        sum += this.buffer[i] * overlap;
      }
      out.push(sum / this.step);
      this.pos = end;
    }
    const drop = Math.floor(this.pos + 1e-9);
    if (drop > 0) {
      this.buffer.splice(0, drop);
      this.pos -= drop;
    }
    return Float32Array.from(out);
  }
}

/** -1..1 の浮動小数点を、クリッピングして signed 16-bit little-endian のバイト列にする。 */
function floatToPcm16(samples) {
  const bytes = new ArrayBuffer(samples.length * 2);
  const view = new DataView(bytes);
  for (let i = 0; i < samples.length; i++) {
    const clipped = Math.max(-1, Math.min(1, samples[i]));
    const value = clipped < 0 ? clipped * 32768 : clipped * 32767;
    view.setInt16(i * 2, Math.round(value), true); // true = little-endian
  }
  return bytes;
}

/** 複数チャンネルを平均してモノラルにする。 */
function mixToMono(channels) {
  if (channels.length === 1) return channels[0];
  const length = channels[0].length;
  const mono = new Float32Array(length);
  for (let c = 0; c < channels.length; c++) {
    for (let i = 0; i < length; i++) mono[i] += channels[c][i] / channels.length;
  }
  return mono;
}

if (typeof registerProcessor === 'function') {
  class PcmCaptureProcessor extends AudioWorkletProcessor {
    constructor() {
      super();
      this.resampler = new Resampler(sampleRate, TARGET_RATE);
      this.pending = [];
      this.port.onmessage = (event) => {
        if (event.data && event.data.type === 'flush') {
          // 停止直前までに録った端数を送り、完了を通知する。
          this.emit(true);
          this.port.postMessage({ type: 'flushed' });
        }
      };
    }

    emit(force) {
      while (this.pending.length >= CHUNK_SAMPLES || (force && this.pending.length > 0)) {
        const chunk = this.pending.splice(0, CHUNK_SAMPLES);
        const bytes = floatToPcm16(Float32Array.from(chunk));
        this.port.postMessage(bytes, [bytes]);
      }
    }

    process(inputs) {
      const channels = inputs[0];
      if (channels && channels.length > 0) {
        const converted = this.resampler.process(mixToMono(channels));
        for (let i = 0; i < converted.length; i++) this.pending.push(converted[i]);
        this.emit(false);
      }
      return true;
    }
  }
  registerProcessor('pcm-capture', PcmCaptureProcessor);
}

// ユニットテスト用（worklet 以外の環境から純粋関数を取り出す）
if (typeof globalThis !== 'undefined') {
  globalThis.__BlindCanvasPcm = { Resampler, floatToPcm16, mixToMono, TARGET_RATE, CHUNK_SAMPLES };
}
