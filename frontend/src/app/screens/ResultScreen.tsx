import { useState } from 'react';
import { ShapeCanvas } from '../../components/ShapeCanvas';
import { modeLabel } from '../../features/game/config';
import type { GameState } from '../../features/game/types';
import {
  buildResultShareCanvas,
  canvasToPngBlob,
  formatElapsed,
  shareOrDownloadResultPng,
} from '../../features/share/resultImage';

type Props = { state: GameState; onRetry: () => void; onHome: () => void };

/** S06 Result。正解と作品を並べ、点数・内訳・ヒント・再挑戦・PNG共有を提供する（AC-UI-001-01, AC-UI-004-01）。 */
export function ResultScreen({ state, onRetry, onHome }: Props) {
  const { stage, result, artwork, config } = state;
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  if (!stage || !result) return null;

  const canShare = !result.incomplete;
  const modeName = modeLabel(config?.mode ?? 'classic');

  const shareResult = async () => {
    if (!canShare || sharing) return;
    setSharing(true);
    setShareNotice(null);
    try {
      const canvas = buildResultShareCanvas({
        gameName: 'Blind Canvas',
        modeLabel: modeName,
        stageTitle: stage.title,
        score: result.score.score,
        elapsedMs: result.elapsedMs,
        shapes: artwork.shapes,
      });
      const blob = await canvasToPngBlob(canvas);
      const outcome = await shareOrDownloadResultPng(blob, `blind-canvas-${stage.id}.png`);
      setShareNotice(
        outcome === 'shared'
          ? '結果画像を共有しました'
          : '結果画像を保存しました（共有メニューが使えない場合の代替）',
      );
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setShareNotice(null);
      } else {
        setShareNotice('結果画像の保存に失敗しました。もう一度お試しください。');
      }
    } finally {
      setSharing(false);
    }
  };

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
      <p className="result-meta" aria-label={`タイム ${formatElapsed(result.elapsedMs)}`}>
        モード: {modeName}
        {config?.custom ? '（Custom）' : ''} ／ タイム: {formatElapsed(result.elapsedMs)}
        （点数には加算しません）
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
      {shareNotice && (
        <p className="notice notice-success" role="status">
          {shareNotice}
        </p>
      )}
      {!canShare && (
        <p className="hint">通信不完全な結果は、通常の結果画像として共有できません。</p>
      )}
      <div className="actions">
        <button type="button" onClick={onHome}>
          {state.returnTo === 'idle' ? 'ホームに戻る' : '設定に戻る'}
        </button>
        <button type="button" onClick={shareResult} disabled={!canShare || sharing}>
          {sharing ? '準備中…' : '結果画像を保存'}
        </button>
        <button type="button" className="primary" onClick={onRetry} autoFocus>
          もう一度
        </button>
      </div>
    </section>
  );
}
