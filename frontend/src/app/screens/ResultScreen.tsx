import { useEffect, useState } from 'react';
import { PRODUCT_NAME } from '../../brand';
import { CheckIcon, HomeIcon, RetryIcon, ShareIcon } from '../../components/Icons';
import { ShapeCanvas } from '../../components/ShapeCanvas';
import { modeLabel } from '../../features/game/config';
import type { GameState } from '../../features/game/types';
import {
  buildResultShareCanvas,
  canvasToPngBlob,
  formatElapsed,
  shareOrDownloadResultPng,
} from '../../features/share/resultImage';

function scoreTone(score: number): { label: string; className: string } {
  if (score >= 90) return { label: 'すばらしい！', className: 'score-badge score-badge-high' };
  if (score >= 70) return { label: 'おしい！', className: 'score-badge score-badge-mid' };
  if (score >= 40) return { label: 'もう一息', className: 'score-badge score-badge-low' };
  return { label: 'また挑戦！', className: 'score-badge score-badge-try' };
}

type Props = { state: GameState; onRetry: () => void; onHome: () => void };

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

/** S06 Result。正解と作品を並べ、点数・内訳・ヒント・再挑戦・PNG共有を提供する（AC-UI-001-01, AC-UI-004-01）。 */
export function ResultScreen({ state, onRetry, onHome }: Props) {
  const { stage, result, artwork, config } = state;
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const targetScore = result?.score.score ?? 0;
  // SSR / 静的テストでは最終点をそのまま出す。クライアントではカウントアップ。
  const [displayScore, setDisplayScore] = useState(targetScore);

  useEffect(() => {
    if (!result) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplayScore(targetScore);
      return;
    }
    setDisplayScore(0);
    let raf = 0;
    let start: number | null = null;
    const durationMs = 900;
    const tick = (now: number) => {
      if (start === null) start = now;
      const p = Math.min(1, (now - start) / durationMs);
      setDisplayScore(Math.round(targetScore * easeOutCubic(p)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [result, targetScore]);

  if (!stage || !result) return null;

  const canShare = !result.incomplete;
  const modeName = modeLabel(config?.mode ?? 'classic');
  const badge = scoreTone(result.score.score);

  const shareResult = async () => {
    if (!canShare || sharing) return;
    setSharing(true);
    setShareNotice(null);
    try {
      const canvas = buildResultShareCanvas({
        gameName: PRODUCT_NAME,
        modeLabel: modeName,
        stageTitle: stage.title,
        score: result.score.score,
        elapsedMs: result.elapsedMs,
        shapes: artwork.shapes,
      });
      const blob = await canvasToPngBlob(canvas);
      const outcome = await shareOrDownloadResultPng(blob, `voice-canvas-${stage.id}.png`);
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
    <section aria-labelledby="result-title" className="result-screen">
      <h2 id="result-title">結果</h2>
      {result.incomplete && (
        <p role="alert" className="notice notice-error">
          最終認識を受け取れなかったため、通信不完全な結果です。
        </p>
      )}
      <p className="score score-pop" aria-label={`スコア ${result.score.score} 点`}>
        <span className="score-value">{displayScore}</span> / 100
      </p>
      {!result.incomplete && (
        <p className={badge.className} role="status">
          <CheckIcon />
          {badge.label}
        </p>
      )}
      <p className="result-meta" aria-label={`タイム ${formatElapsed(result.elapsedMs)}`}>
        モード: {modeName}
        {config?.custom ? '（Custom）' : ''} ／ タイム: {formatElapsed(result.elapsedMs)}
        （点数には加算しません）
      </p>
      {/* お題名は見出しにせず補足表示（DRAWING: 結果では表示／見た目とのギャップを煽りすぎない） */}
      <p className="hint result-stage-title">お題: {stage.title}</p>
      <div className="play-grid result-compare">
        <figure className="result-panel">
          <figcaption>正解</figcaption>
          <ShapeCanvas shapes={stage.shapes} label="正解の絵" />
        </figure>
        <figure className="result-panel">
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
          {result.score.breakdown.map((item, i) => (
            <tr key={item.key} className="breakdown-row" style={{ animationDelay: `${0.35 + i * 0.06}s` }}>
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
        <button type="button" className="btn-with-icon" onClick={onHome}>
          <HomeIcon />
          {state.returnTo === 'idle' ? 'ホームに戻る' : '設定に戻る'}
        </button>
        <button type="button" className="btn-with-icon" onClick={shareResult} disabled={!canShare || sharing}>
          <ShareIcon />
          {sharing ? '準備中…' : '結果画像を保存'}
        </button>
        <button type="button" className="primary btn-with-icon" onClick={onRetry} autoFocus>
          <RetryIcon />
          もう一度
        </button>
      </div>
    </section>
  );
}
