import { ShapeCanvas } from '../../components/ShapeCanvas';
import type { GameState } from '../../features/game/types';
import { useNow } from '../useNow';

type Props = { state: GameState; onCancel: () => void };

/** S04 Observe（Memory / Full Blind）。観察中は録音・送信しない。 */
export function ObserveScreen({ state, onCancel }: Props) {
  const now = useNow(state.phase === 'OBSERVING');
  const remaining =
    state.observeDeadline === null
      ? null
      : Math.max(0, Math.ceil((state.observeDeadline - now) / 1000));

  return (
    <section aria-labelledby="observe-title">
      <div className="play-header">
        <h2 id="observe-title">記憶フェーズ</h2>
        <p className="timer" role="timer" aria-label="観察の残り時間">
          {remaining === null ? '' : `残り ${remaining} 秒`}
        </p>
      </div>
      <p>図形・色・大きさ・位置を覚えてください。観察が終わると正解は非表示になります。</p>
      <p className="hint">この間は音声を送信しません。</p>
      {state.stage && (
        <figure>
          <figcaption>お題</figcaption>
          <ShapeCanvas shapes={state.stage.shapes} label="お題の絵" />
        </figure>
      )}
      <div className="actions">
        <button type="button" onClick={onCancel}>
          キャンセル
        </button>
      </div>
    </section>
  );
}
