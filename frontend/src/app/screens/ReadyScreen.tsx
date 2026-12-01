import type { GameState } from '../../features/game/types';

type Props = { state: GameState; onCancel: () => void };

/** S03 Ready。準備完了後は自動開始（開始前はAmiVoiceへ送信しない）。 */
export function ReadyScreen({ state, onCancel }: Props) {
  const ready = state.phase === 'READY';
  return (
    <section aria-labelledby="ready-title">
      <h2 id="ready-title">準備</h2>
      {state.inputMode === 'voice' ? (
        <p>
          マイクを準備しています。<strong>開始前は音声を送信しません</strong>
          。開始後は、描画指示の音声が AmiVoice へ送信されます（アプリは保存しません）。
        </p>
      ) : (
        <p>
          <strong>テキスト入力モード</strong>（練習・開発用）です。マイクは使わず、音声はどこにも送信されません。
        </p>
      )}
      <p role="status">
        {ready ? '準備完了。まもなく開始します…' : '準備中…'}
      </p>
      <div className="actions">
        <button type="button" onClick={onCancel}>
          キャンセル
        </button>
      </div>
    </section>
  );
}
