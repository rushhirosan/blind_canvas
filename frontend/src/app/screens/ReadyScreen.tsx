import type { GameState } from '../../features/game/types';

type Props = { state: GameState; onStart: () => void; onCancel: () => void };

/** S03 Ready。mockではマイクを使わない。実API接続時は音声送信の説明・同意をここに置く（TASK-008以降）。 */
export function ReadyScreen({ state, onStart, onCancel }: Props) {
  const ready = state.phase === 'READY';
  return (
    <section aria-labelledby="ready-title">
      <h2 id="ready-title">準備</h2>
      {state.inputMode === 'voice' ? (
        <p>
          マイクを使用中です。<strong>開始</strong>を押すまで音声は送信されません。開始後は、描画指示の音声が
          AmiVoiceへ送信されます（アプリは保存しません）。
        </p>
      ) : (
        <p>
          <strong>テキスト入力モード</strong>（練習・開発用）です。マイクは使わず、音声はどこにも送信されません。
        </p>
      )}
      <p role="status">{ready ? '準備完了。開始できます' : '準備中…'}</p>
      <div className="actions">
        <button type="button" onClick={onCancel}>
          キャンセル
        </button>
        <button type="button" className="primary" onClick={onStart} disabled={!ready}>
          開始
        </button>
      </div>
    </section>
  );
}
