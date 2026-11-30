import { describe, expect, it } from 'vitest';
import { AmiVoiceSpeechAdapter, MAX_BUFFERED_BYTES, parseServerMessage, type SocketLike } from '../src/features/speech/amivoice';
import { MicrophoneError, type MicrophoneCapture, type OpenMicrophone } from '../src/features/speech/microphone';
import type { SpeechEvent } from '../src/features/speech/types';
import { errorFromEvent } from '../src/features/game/useGame';
import { speechSocketUrl } from '../src/features/speech/factory';

class FakeSocket implements SocketLike {
  readyState = 1;
  bufferedAmount = 0;
  binaryType = '';
  sent: Array<string | ArrayBuffer> = [];
  closedWith: number | null = null;
  onopen: SocketLike['onopen'] = null;
  onmessage: SocketLike['onmessage'] = null;
  onclose: SocketLike['onclose'] = null;
  onerror: SocketLike['onerror'] = null;
  send(data: string | ArrayBuffer) {
    this.sent.push(data);
  }
  close(code?: number) {
    this.closedWith = code ?? 1000;
    this.readyState = 3;
  }
  // テスト用
  open() {
    this.onopen?.({});
  }
  receive(obj: unknown) {
    this.onmessage?.({ data: typeof obj === 'string' ? obj : JSON.stringify(obj) });
  }
  drop() {
    this.readyState = 3;
    this.onclose?.({});
  }
  json() {
    return this.sent.filter((s): s is string => typeof s === 'string').map((s) => JSON.parse(s));
  }
  audio() {
    return this.sent.filter((s): s is ArrayBuffer => typeof s !== 'string');
  }
}

class FakeMic {
  closed = 0;
  flushed = 0;
  onChunk: (pcm: ArrayBuffer) => void = () => {};
  onTrackEnded: (() => void) | undefined;
  flushChunk: ArrayBuffer | null = null;
  capture: MicrophoneCapture = {
    flush: async () => {
      this.flushed += 1;
      if (this.flushChunk) this.onChunk(this.flushChunk);
    },
    close: () => {
      this.closed += 1;
    },
  };
  open: OpenMicrophone = async (onChunk, options) => {
    this.onChunk = onChunk;
    this.onTrackEnded = options?.onTrackEnded;
    return this.capture;
  };
}

const chunk = (n = 3200) => new ArrayBuffer(n);

async function setup(mic = new FakeMic(), openMicrophone: OpenMicrophone = mic.open) {
  const socket = new FakeSocket();
  const adapter = new AmiVoiceSpeechAdapter({ url: 'ws://test/ws/speech', createSocket: () => socket, openMicrophone });
  const events: SpeechEvent[] = [];
  adapter.onEvent((e) => events.push(e));
  const preparing = adapter.prepare();
  await Promise.resolve();
  await Promise.resolve();
  socket.open();
  await preparing;
  return { adapter, socket, mic, events };
}

async function toStreaming() {
  const ctx = await setup();
  ctx.socket.receive({ type: 'ready' });
  await ctx.adapter.start(60);
  ctx.socket.receive({ type: 'started' });
  return ctx;
}

describe('REQ-SP-001/002 AmiVoiceSpeechAdapter: 準備と開始', () => {
  it('prepare: マイク取得→接続→prepare送信→ready通知。URLは同一オリジンの /ws/speech', async () => {
    const { socket, events } = await setup();
    expect(socket.binaryType).toBe('arraybuffer');
    expect(socket.json()).toEqual([{ type: 'prepare' }]);
    socket.receive({ type: 'ready' });
    expect(events).toEqual([{ type: 'ready' }]);
    expect(speechSocketUrl({ protocol: 'https:', host: 'example.com' })).toBe('wss://example.com/ws/speech');
    expect(speechSocketUrl({ protocol: 'http:', host: 'localhost:5173' })).toBe('ws://localhost:5173/ws/speech');
  });

  it('AC-SP-002-01 / AC-SP-002-02: startedを受け取るまで（Ready中のマイク有効時を含め）音声を送信しない', async () => {
    const { adapter, socket, mic } = await setup();
    mic.onChunk(chunk()); // ready前
    socket.receive({ type: 'ready' });
    mic.onChunk(chunk()); // start前
    await adapter.start(60);
    mic.onChunk(chunk()); // started待ち
    expect(socket.audio()).toHaveLength(0);
    expect(socket.json().at(-1)).toEqual({ type: 'start', drawSeconds: 60 });
    socket.receive({ type: 'started' });
    mic.onChunk(chunk());
    expect(socket.audio()).toHaveLength(1);
  });

  it('startedイベントを通知してからPCMを送る', async () => {
    const { events } = await toStreaming();
    expect(events.map((e) => e.type)).toEqual(['ready', 'started']);
  });
});

describe('REQ-SP-003 途中結果と確定結果', () => {
  it('partialとfinalをイベントにする（segmentIdはそのまま）', async () => {
    const { socket, events } = await toStreaming();
    socket.receive({ type: 'partial', text: '中央に赤い' });
    socket.receive({ type: 'final', segmentId: 1, text: '中央に赤い丸を描いて' });
    expect(events.slice(2)).toEqual([
      { type: 'partial', text: '中央に赤い' },
      { type: 'final', segmentId: 1, text: '中央に赤い丸を描いて' },
    ]);
  });

  it('不正なサーバメッセージは握りつぶさずエラーにして解放する', async () => {
    const { socket, events, mic } = await setup();
    socket.receive('not json');
    expect(events.at(-1)).toMatchObject({ type: 'error', code: 'INVALID_SERVER_MESSAGE' });
    expect(mic.closed).toBe(1);
    expect(socket.closedWith).toBe(1000);
  });

  it('parseServerMessage: 契約に合うものだけ受理する', () => {
    expect(parseServerMessage('{"type":"final","segmentId":0,"text":"x"}')).toBeNull();
    expect(parseServerMessage('{"type":"final","segmentId":1.5,"text":"x"}')).toBeNull();
    expect(parseServerMessage('{"type":"final","segmentId":1}')).toBeNull();
    expect(parseServerMessage('{"type":"partial","text":1}')).toBeNull();
    expect(parseServerMessage('{"type":"error","code":"","message":"m"}')).toBeNull();
    expect(parseServerMessage('{"type":"zzz"}')).toBeNull();
    expect(parseServerMessage('[]')).toBeNull();
    expect(parseServerMessage(new ArrayBuffer(1))).toBeNull();
    expect(parseServerMessage('{"type":"ended"}')).toEqual({ type: 'ended' });
    expect(parseServerMessage('{"type":"error","code":"X","message":"m"}')).toEqual({ type: 'error', code: 'X', message: 'm' });
  });
});

describe('REQ-SP-004 終了', () => {
  it('stop: 端数をflushして送り、stopを送信、マイクを即解放。残りのfinalとendedは受理する', async () => {
    const { adapter, socket, mic, events } = await toStreaming();
    mic.flushChunk = chunk(640);
    await adapter.stop();
    expect(mic.flushed).toBe(1);
    expect(socket.audio().map((a) => a.byteLength)).toEqual([640]); // 停止直前の端数だけ送る
    expect(socket.json().at(-1)).toEqual({ type: 'stop' });
    expect(mic.closed).toBe(1); // マイク使用インジケータを消す
    mic.onChunk(chunk()); // 停止後のPCMは送らない
    expect(socket.audio()).toHaveLength(1);

    socket.receive({ type: 'final', segmentId: 1, text: '最後の発話' });
    socket.receive({ type: 'ended' });
    expect(events.slice(-2)).toEqual([{ type: 'final', segmentId: 1, text: '最後の発話' }, { type: 'ended' }]);
    expect(socket.closedWith).toBe(1000); // ended後に接続も解放
  });

  it('stopは二重に呼んでも一度しか送らない（StrictModeの二重effect対策）', async () => {
    const { adapter, socket } = await toStreaming();
    await Promise.all([adapter.stop(), adapter.stop()]);
    expect(socket.json().filter((m) => m.type === 'stop')).toHaveLength(1);
  });

  it('started前のstopは何もしない', async () => {
    const { adapter, socket } = await setup();
    await adapter.stop();
    expect(socket.json().some((m) => m.type === 'stop')).toBe(false);
  });
});

describe('REQ-SP-005 / REQ-GM-004 エラーと解放', () => {
  it.each([
    ['denied', 'MIC_DENIED'],
    ['unsupported', 'MIC_UNSUPPORTED'],
    ['failed', 'MIC_FAILED'],
  ] as const)('マイク%s → %s エラー。接続は作らない', async (kind, code) => {
    const socket = new FakeSocket();
    let created = 0;
    const adapter = new AmiVoiceSpeechAdapter({
      url: 'ws://x',
      createSocket: () => {
        created += 1;
        return socket;
      },
      openMicrophone: async () => {
        throw new MicrophoneError(kind);
      },
    });
    const events: SpeechEvent[] = [];
    adapter.onEvent((e) => events.push(e));
    await adapter.prepare();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'error', code });
    expect(created).toBe(0);
  });

  it('サーバのerrorは通知して、マイクと接続を解放する', async () => {
    const { socket, mic, events } = await toStreaming();
    socket.receive({ type: 'error', code: 'UPSTREAM_AUTH', message: '音声認識サービスの認証に失敗しました' });
    expect(events.at(-1)).toMatchObject({ type: 'error', code: 'UPSTREAM_AUTH' });
    expect(mic.closed).toBe(1);
    expect(socket.closedWith).toBe(1000);
  });

  it('終了前の切断は CONNECTION_LOST を一度だけ通知して解放する', async () => {
    const { socket, mic, events } = await toStreaming();
    socket.drop();
    socket.drop();
    expect(events.filter((e) => e.type === 'error')).toEqual([
      { type: 'error', code: 'CONNECTION_LOST', message: expect.any(String) },
    ]);
    expect(mic.closed).toBe(1);
  });

  it('ended後の切断はエラーにしない', async () => {
    const { socket, events } = await toStreaming();
    socket.receive({ type: 'ended' });
    socket.drop();
    expect(events.filter((e) => e.type === 'error')).toHaveLength(0);
  });

  it('送信バッファが溜まったら無制限に蓄積せず中断する', async () => {
    const { socket, mic, events } = await toStreaming();
    socket.bufferedAmount = MAX_BUFFERED_BYTES + 1;
    mic.onChunk(chunk());
    expect(events.at(-1)).toMatchObject({ type: 'error', code: 'CONGESTION' });
    expect(socket.audio()).toHaveLength(0);
    expect(mic.closed).toBe(1);
  });

  it('マイクtrack終了（権限取消など）で MIC_ENDED を通知して解放する', async () => {
    const { mic, events, socket } = await toStreaming();
    expect(mic.onTrackEnded).toBeTypeOf('function');
    mic.onTrackEnded?.();
    expect(events.at(-1)).toMatchObject({ type: 'error', code: 'MIC_ENDED' });
    expect(mic.closed).toBe(1);
    expect(socket.closedWith).toBe(1000);
  });

  it('dispose: マイク・接続を解放し、以降のイベントを通知しない', async () => {
    const { adapter, socket, mic, events } = await toStreaming();
    const before = events.length;
    adapter.dispose();
    expect(mic.closed).toBe(1);
    expect(socket.closedWith).toBe(1000);
    socket.receive({ type: 'final', segmentId: 9, text: 'x' });
    mic.onChunk(chunk());
    expect(events).toHaveLength(before);
  });

  it('prepare中にdisposeされたらマイクを開いたままにしない', async () => {
    const mic = new FakeMic();
    let release: (c: MicrophoneCapture) => void = () => {};
    const adapter = new AmiVoiceSpeechAdapter({
      url: 'ws://x',
      createSocket: () => new FakeSocket(),
      openMicrophone: () => new Promise<MicrophoneCapture>((r) => (release = r)),
    });
    const preparing = adapter.prepare();
    adapter.dispose();
    release(mic.capture);
    await preparing;
    expect(mic.closed).toBe(1);
  });
});

describe('エラーの分類（UI向け）', () => {
  const ev = (code: string) => errorFromEvent({ type: 'error', code, message: 'm' });
  it('マイク系・API/制限系・通信系を区別する', () => {
    expect(ev('MIC_DENIED').kind).toBe('mic_denied');
    expect(ev('MIC_UNSUPPORTED').kind).toBe('mic_unsupported');
    expect(ev('MIC_ENDED').kind).toBe('mic_unsupported');
    for (const c of ['UPSTREAM_AUTH', 'UPSTREAM_BUSY', 'BUDGET_EXCEEDED', 'RATE_LIMITED', 'CAPACITY', 'PROVIDER_DISABLED']) {
      expect(ev(c).kind).toBe('api');
    }
    for (const c of ['CONNECTION_LOST', 'CONGESTION', 'CONNECTION_TIMEOUT']) expect(ev(c).kind).toBe('connection');
    expect(ev('UPSTREAM_AUTH').message).toBe('m');
  });
});
