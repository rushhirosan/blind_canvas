import { AmiVoiceSpeechAdapter, type SocketLike } from './amivoice';
import { openMicrophone } from './microphone';
import { MockSpeechAdapter } from './mock';
import type { SpeechAdapter } from './types';

/** text: 開発・練習用のテキスト入力(mock) / voice: マイク + サーバ経由のAmiVoice */
export type InputMode = 'text' | 'voice';

export function speechSocketUrl(loc: Pick<Location, 'protocol' | 'host'> = window.location): string {
  return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}/ws/speech`;
}

export function createSpeechAdapter(mode: InputMode): SpeechAdapter {
  if (mode === 'voice') {
    return new AmiVoiceSpeechAdapter({
      url: speechSocketUrl(),
      createSocket: (url) => new WebSocket(url) as unknown as SocketLike,
      openMicrophone,
    });
  }
  return new MockSpeechAdapter();
}
