import type { GameState } from '../../features/game/types';

type Props = {
  state: GameState;
  /** 同じ設定でもう一度接続・マイク準備を試す（GAME 3.3）。 */
  onRetry: () => void;
  onBack: () => void;
};

/** S07 Error。生の上流エラー本文やAPIキーは表示しない。 */
export function ErrorScreen({ state, onRetry, onBack }: Props) {
  const canRetry = state.config !== null && state.stage !== null;
  return (
    <section aria-labelledby="error-title">
      <h2 id="error-title">問題が発生しました</h2>
      <p role="alert">{state.error?.message ?? '予期しないエラーが発生しました'}</p>
      <p>不完全なゲームはスコアとして記録されません。</p>
      <div className="actions">
        <button type="button" onClick={onBack}>
          条件選択に戻る
        </button>
        <button type="button" className="primary" onClick={onRetry} disabled={!canRetry} autoFocus>
          再試行
        </button>
      </div>
    </section>
  );
}
