import type { SpeechAdapter, SpeechEvent, SpeechEventHandler } from './types';

type MockState = 'idle' | 'prepared' | 'started' | 'stopped' | 'disposed';

/**
 * REQ-SP-001: APIキー・音声なしで動く開発用アダプター。
 * テキストから final を生成し、本番と同じパーサー・reducerを通す。
 * segmentId は接続（インスタンス）ごとの単調増加。
 */
export class MockSpeechAdapter implements SpeechAdapter {
  private readonly handlers = new Set<SpeechEventHandler>();
  private state: MockState = 'idle';
  private segmentId = 0;

  async prepare(): Promise<void> {
    if (this.state === 'disposed') return;
    this.state = 'prepared';
    this.emit({ type: 'ready' });
  }

  async start(_drawSeconds: number): Promise<void> {
    if (this.state !== 'prepared') {
      this.emit({ type: 'error', code: 'INVALID_STATE', message: '準備が完了していません' });
      return;
    }
    this.state = 'started';
    this.emit({ type: 'started' });
  }

  async stop(): Promise<void> {
    if (this.state !== 'started') return;
    this.state = 'stopped';
    this.emit({ type: 'ended' });
  }

  dispose(): void {
    this.state = 'disposed';
    this.handlers.clear();
  }

  onEvent(handler: SpeechEventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  /** テキスト入力を確定発話として流す。start前・stop後は受け付けず false を返す。 */
  submitText(text: string): boolean {
    if (this.state !== 'started') return false;
    this.segmentId += 1;
    this.emit({ type: 'final', segmentId: this.segmentId, text });
    return true;
  }

  /** 途中結果の表示確認用。 */
  submitPartial(text: string): boolean {
    if (this.state !== 'started') return false;
    this.emit({ type: 'partial', text });
    return true;
  }

  private emit(event: SpeechEvent): void {
    for (const handler of [...this.handlers]) handler(event);
  }
}
