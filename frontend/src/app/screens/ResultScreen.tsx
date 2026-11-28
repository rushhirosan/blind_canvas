import { ShapeCanvas } from '../../components/ShapeCanvas';
import type { GameState } from '../../features/game/types';

type Props = { state: GameState; onRetry: () => void; onHome: () => void };

/** S06 Result。正解と作品を並べ、点数・内訳・ヒント・再挑戦を提供する（AC-UI-001-01）。 */
export function ResultScreen({ state, onRetry, onHome }: Props) {
  const { stage, result, artwork } = state;
  if (!stage || !result) return null;
  return (
    <section aria-labelledby="result-title">
      <h2 id="result-title">結果: {stage.title}</h2>
      {result.incomplete && (
        <p role="alert" className="notice notice-error">
          最終認識を受け取れなかったため、通信不完全な結果です。
        </p>
      )}
      <p className="score" aria-label={`スコア ${result.score.score} 点`}>
        <span className="score-value">{result.score.score}</span> / 100
      </p>
      <div className="play-grid">
        <figure>
          <figcaption>正解</figcaption>
          <ShapeCanvas shapes={stage.shapes} label="正解の絵" />
        </figure>
        <figure>
          <figcaption>あなたの作品</figcaption>
          <ShapeCanvas shapes={artwork.shapes} label="あなたの作品" />
        </figure>
      </div>
      <h3>内訳</h3>
      <table className="breakdown">
        <thead>
          <tr>
            <th scope="col">項目</th>
            <th scope="col">得点</th>
          </tr>
        </thead>
        <tbody>
          {result.score.breakdown.map((item) => (
            <tr key={item.key}>
              <th scope="row">{item.label}</th>
              <td>
                {item.points.toFixed(1)} / {item.max}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {result.score.hints.length > 0 && (
        <ul className="hints" aria-label="ヒント">
          {result.score.hints.map((hint) => (
            <li key={hint}>{hint}</li>
          ))}
        </ul>
      )}
      <div className="actions">
        <button type="button" onClick={onHome}>
          設定に戻る
        </button>
        <button type="button" className="primary" onClick={onRetry} autoFocus>
          もう一度
        </button>
      </div>
    </section>
  );
}
