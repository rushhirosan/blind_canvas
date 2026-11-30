// ブラウザのマイクを取得し、AudioWorklet（public/worklets/pcm-capture.js）で
// 16kHz mono PCM(s16le) の100msチャンクにする。音声はメモリ上でコールバックに渡すだけで保存しない。

export type MicrophoneErrorKind = 'unsupported' | 'denied' | 'failed';

export class MicrophoneError extends Error {
  constructor(readonly kind: MicrophoneErrorKind) {
    super(kind);
  }
}

export interface MicrophoneCapture {
  /** 端数のサンプルを送り出す。停止直前に呼ぶ。 */
  flush(): Promise<void>;
  /** track.stop / AudioContext.close / ノード切断を行う。何度呼んでもよい。 */
  close(): void;
}

export type OpenMicrophoneOptions = {
  /** 権限取消・デバイス切断など、アプリ外の理由で track が終わったとき。自前の close では呼ばない。 */
  onTrackEnded?: () => void;
};

export type OpenMicrophone = (
  onChunk: (pcm: ArrayBuffer) => void,
  options?: OpenMicrophoneOptions,
) => Promise<MicrophoneCapture>;

const WORKLET_URL = '/worklets/pcm-capture.js';
const FLUSH_TIMEOUT_MS = 500;

export const openMicrophone: OpenMicrophone = async (onChunk, options = {}) => {
  const AudioContextCtor: typeof AudioContext | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!navigator.mediaDevices?.getUserMedia || !AudioContextCtor || typeof AudioWorkletNode === 'undefined') {
    throw new MicrophoneError('unsupported');
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (e) {
    const name = e instanceof DOMException ? e.name : '';
    throw new MicrophoneError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'failed');
  }

  // サンプルレートは固定せず、実際の AudioContext のレートからworkletが16kHzへ変換する。
  const context = new AudioContextCtor();
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    stream.getTracks().forEach((track) => track.stop());
    source?.disconnect();
    node?.disconnect();
    if (node) node.port.onmessage = null;
    void context.close().catch(() => undefined);
  };
  let source: MediaStreamAudioSourceNode | undefined;
  let node: AudioWorkletNode | undefined;
  let onFlushed: (() => void) | null = null;

  // 権限取消・デバイス切断（GAME.md 11）。自前 close の track.stop では closed=true のあとに ended が来るので無視する。
  for (const track of stream.getAudioTracks()) {
    track.addEventListener('ended', () => {
      if (!closed) options.onTrackEnded?.();
    });
  }

  try {
    await context.audioWorklet.addModule(WORKLET_URL);
    if (context.state === 'suspended') await context.resume();
    source = context.createMediaStreamSource(stream);
    node = new AudioWorkletNode(context, 'pcm-capture', { numberOfInputs: 1, numberOfOutputs: 0 });
    node.port.onmessage = (event: MessageEvent<unknown>) => {
      const data = event.data;
      if (data instanceof ArrayBuffer) onChunk(data);
      else if (typeof data === 'object' && data !== null && (data as { type?: unknown }).type === 'flushed') onFlushed?.();
    };
    source.connect(node);
  } catch {
    close(); // 途中で失敗してもマイクを開いたままにしない
    throw new MicrophoneError('failed');
  }

  return {
    flush: () =>
      new Promise<void>((resolve) => {
        if (closed || !node) return resolve();
        const timer = window.setTimeout(resolve, FLUSH_TIMEOUT_MS);
        onFlushed = () => {
          window.clearTimeout(timer);
          resolve();
        };
        node.port.postMessage({ type: 'flush' });
      }),
    close,
  };
};
