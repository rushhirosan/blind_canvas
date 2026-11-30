import { MicrophoneError, type MicrophoneCapture, type OpenMicrophone } from './microphone';
import type { SpeechAdapter, SpeechEvent, SpeechEventHandler } from './types';

/** WebSocket のうち使う部分だけ（テストで差し替えられるようにする）。 */
export interface SocketLike {
  readyState: number;
  bufferedAmount: number;
  binaryType: string;
  send(data: string | ArrayBuffer): void;
  close(code?: number): void;
  onopen: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev: unknown) => void) | null;
  onerror: ((ev: unknown) => void) | null;
}

export type AmiVoiceAdapterDeps = {
  url: string;
  createSocket: (url: string) => SocketLike;
  openMicrophone: OpenMicrophone;
};

const WS_OPEN = 1;
/** 送信バッファがこれ以上溜まったら通信遅延とみなして中断する（無制限に蓄積しない）。約8秒分。 */
export const MAX_BUFFERED_BYTES = 256_000;

/** サーバ→クライアントのメッセージを検証して SpeechEvent にする。不正なら null。 */
export function parseServerMessage(raw: unknown): SpeechEvent | null {
  if (typeof raw !== 'string') return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const m = data as Record<string, unknown>;
  switch (m.type) {
    case 'ready':
    case 'started':
    case 'ended':
      return { type: m.type };
    case 'partial':
      return typeof m.text === 'string' ? { type: 'partial', text: m.text } : null;
    case 'final':
      return Number.isInteger(m.segmentId) && (m.segmentId as number) >= 1 && typeof m.text === 'string'
        ? { type: 'final', segmentId: m.segmentId as number, text: m.text }
        : null;
    case 'error':
      return typeof m.code === 'string' && m.code !== '' && typeof m.message === 'string'
        ? { type: 'error', code: m.code, message: m.message }
        : null;
    default:
      return null;
  }
}

type State = 'idle' | 'preparing' | 'ready' | 'starting' | 'streaming' | 'stopping' | 'done';

const MIC_MESSAGES = {
  unsupported: 'このブラウザはマイク入力に対応していません。テキスト入力を使うか、別のブラウザをお試しください',
  denied: 'マイクの使用が許可されませんでした。ブラウザのサイト設定でマイクを許可してください',
  failed: 'マイクを開始できませんでした。接続を確認してもう一度お試しください',
} as const;

/**
 * 自アプリのWebSocket(`/ws/speech`)経由で AmiVoice を使うアダプター（REQ-SP-001〜004）。
 * - 音声は `started` を受け取った後だけ送る。
 * - 途中結果(partial)は表示用イベント、確定結果(final)のみがゲームに適用される。
 * - 停止後はマイクを即座に解放し、残りの final と ended はサーバ接続で受け取る。
 */
export class AmiVoiceSpeechAdapter implements SpeechAdapter {
  private readonly handlers = new Set<SpeechEventHandler>();
  private state: State = 'idle';
  private socket: SocketLike | null = null;
  private mic: MicrophoneCapture | null = null;
  private disposed = false;

  constructor(private readonly deps: AmiVoiceAdapterDeps) {}

  async prepare(): Promise<void> {
    if (this.state !== 'idle') return;
    this.state = 'preparing';
    try {
      // マイク許可を先に得る。start までは取得した音声を捨てる（送信しない）。
      // track 終了（権限取消・デバイス切断）はゲームを失敗扱いにする（GAME.md 11 / TASK-012）。
      const mic = await this.deps.openMicrophone((chunk) => this.onChunk(chunk), {
        onTrackEnded: () =>
          this.fail(
            'MIC_ENDED',
            'マイクが切断されました。ブラウザのサイト設定と接続を確認してもう一度お試しください',
          ),
      });
      if (this.disposed) {
        mic.close();
        return;
      }
      this.mic = mic;
    } catch (e) {
      const kind = e instanceof MicrophoneError ? e.kind : 'failed';
      this.fail(`MIC_${kind.toUpperCase()}`, MIC_MESSAGES[kind]);
      return;
    }
    await this.openSocket();
  }

  async start(drawSeconds: number): Promise<void> {
    if (this.state !== 'ready' || !this.socket) {
      this.fail('INVALID_STATE', '準備が完了していません');
      return;
    }
    this.state = 'starting';
    this.socket.send(JSON.stringify({ type: 'start', drawSeconds }));
  }

  async stop(): Promise<void> {
    if (this.state !== 'streaming') return; // 二重呼び出し・開始前は何もしない
    // 停止直前までに録った端数をまず送り、その後は音声を送らない。
    await this.mic?.flush();
    if (this.state !== 'streaming') return;
    this.state = 'stopping';
    this.mic?.close();
    this.mic = null;
    if (this.socket?.readyState === WS_OPEN) this.socket.send(JSON.stringify({ type: 'stop' }));
  }

  dispose(): void {
    this.disposed = true;
    this.handlers.clear();
    this.state = 'done';
    this.releaseResources();
  }

  onEvent(handler: SpeechEventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  private emit(event: SpeechEvent): void {
    for (const handler of [...this.handlers]) handler(event);
  }

  private onChunk(chunk: ArrayBuffer): void {
    const socket = this.socket;
    if (this.state !== 'streaming' || !socket || socket.readyState !== WS_OPEN) return; // started前・停止後は送らない
    if (socket.bufferedAmount > MAX_BUFFERED_BYTES) {
      this.fail('CONGESTION', '通信が遅れているため中断しました。回線を確認してもう一度お試しください');
      return;
    }
    socket.send(chunk);
  }

  private openSocket(): Promise<void> {
    return new Promise<void>((resolve) => {
      const socket = this.deps.createSocket(this.deps.url);
      socket.binaryType = 'arraybuffer';
      this.socket = socket;
      socket.onopen = () => {
        socket.send(JSON.stringify({ type: 'prepare' }));
        resolve();
      };
      socket.onmessage = (ev) => this.onMessage(ev.data);
      socket.onerror = () => {
        // 詳細はUIに出さない。切断・失敗は onclose / fail で一度だけ通知する。
      };
      socket.onclose = () => {
        if (this.state !== 'done') this.fail('CONNECTION_LOST', '通信が切断されました。もう一度お試しください');
        resolve();
      };
    });
  }

  private onMessage(raw: unknown): void {
    if (this.state === 'done') return;
    const event = parseServerMessage(raw);
    if (!event) {
      this.fail('INVALID_SERVER_MESSAGE', '予期しない応答を受信しました');
      return;
    }
    switch (event.type) {
      case 'ready':
        if (this.state === 'preparing') {
          this.state = 'ready';
          this.emit(event);
        }
        break;
      case 'started':
        if (this.state === 'starting') {
          this.state = 'streaming';
          this.emit(event);
        }
        break;
      case 'partial':
      case 'final':
        if (this.state === 'streaming' || this.state === 'stopping') this.emit(event);
        break;
      case 'ended':
        this.state = 'done';
        this.emit(event);
        this.releaseResources();
        break;
      case 'error':
        this.state = 'done';
        this.emit(event);
        this.releaseResources();
        break;
    }
  }

  /** 失敗を一度だけ通知し、マイクと接続を解放する。 */
  private fail(code: string, message: string): void {
    if (this.state === 'done') return;
    this.state = 'done';
    this.emit({ type: 'error', code, message });
    this.releaseResources();
  }

  private releaseResources(): void {
    this.mic?.close();
    this.mic = null;
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
      try {
        socket.close(1000);
      } catch {
        // すでに閉じている
      }
    }
  }
}
