// REQ-SP-001: Mock と AmiVoice を同一インターフェースで扱う（SPEECH.md 10.5）。
// イベントは contracts/speech.schema.json の serverMessage に対応する。
export type SpeechEvent =
  | { type: 'ready' }
  | { type: 'started' }
  | { type: 'partial'; text: string }
  | { type: 'final'; segmentId: number; text: string }
  | { type: 'ended' }
  | { type: 'error'; code: string; message: string };

export type SpeechEventHandler = (event: SpeechEvent) => void;

export interface SpeechAdapter {
  prepare(): Promise<void>;
  start(drawSeconds: number): Promise<void>;
  stop(): Promise<void>;
  dispose(): void;
  /** 購読を解除する関数を返す。 */
  onEvent(handler: SpeechEventHandler): () => void;
}
