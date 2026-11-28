import type { GameState } from '../../features/game/types';

type Props = { state: GameState; onBack: () => void };

/** S07 Error。生の上流エラー本文やAPIキーは表示しない。 */
export function ErrorScreen({ state, onBack }: Props) {
  return (
    <section aria-labelledby="error-title">
      <h2 id="error-title">問題が発生しました</h2>
      <p role="alert">{state.error?.message ?? '予期しないエラーが発生しました'}</p>
      <p>不完全なゲームはスコアとして記録されません。</p>
      <div className="actions">
        <button type="button" className="primary" onClick={onBack} autoFocus>
          設定に戻る
        </button>
      </div>
    </section>
  );
}
