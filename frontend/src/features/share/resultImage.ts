import { shapeToSvg, VIEW_BOX_SIZE } from '../../domain/drawing/svg';
import type { Shape } from '../../domain/drawing/types';

export type ResultSharePayload = {
  gameName: string;
  modeLabel: string;
  stageTitle: string;
  score: number;
  elapsedMs: number;
  shapes: readonly Shape[];
};

const CANVAS_W = 720;
const PAD = 32;
const ART_SIZE = 480;

/** 経過秒を表示用に整形（点数には使わない）。 */
export function formatElapsed(elapsedMs: number): string {
  const totalSec = Math.max(0, Math.round(elapsedMs / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return m > 0 ? `${m}分${s}秒` : `${s}秒`;
}

/** 作品SVG相当を Canvas に描画する（正解・発話は含めない）。 */
function paintArtwork(ctx: CanvasRenderingContext2D, shapes: readonly Shape[], x: number, y: number, size: number) {
  const scale = size / VIEW_BOX_SIZE;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, VIEW_BOX_SIZE, VIEW_BOX_SIZE);
  ctx.strokeStyle = '#c9ced6';
  ctx.lineWidth = 2 / scale;
  ctx.strokeRect(0, 0, VIEW_BOX_SIZE, VIEW_BOX_SIZE);

  for (const shape of shapes) {
    const p = shapeToSvg(shape);
    ctx.fillStyle = p.fill;
    if (p.tag === 'circle') {
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    if (p.tag === 'polygon') {
      const pts = p.points.split(/\s+/).map((pair) => pair.split(',').map(Number) as [number, number]);
      ctx.save();
      if (p.transform) applyRotate(ctx, p.transform);
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      continue;
    }
    ctx.save();
    if (p.transform) applyRotate(ctx, p.transform);
    ctx.fillRect(p.x, p.y, p.width, p.height);
    ctx.restore();
  }
  ctx.restore();
}

/** `rotate(deg cx cy)` のみ対応（shapeToSvg の出力形式）。 */
function applyRotate(ctx: CanvasRenderingContext2D, transform: string) {
  const m = /^rotate\(([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\)$/.exec(transform.trim());
  if (!m) return;
  const deg = Number(m[1]);
  const cx = Number(m[2]);
  const cy = Number(m[3]);
  ctx.translate(cx, cy);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.translate(-cx, -cy);
}

/**
 * 結果PNGを端末内で生成する（REQ-UI-004）。
 * 含める: 作品・スコア・ゲーム名・モード・お題名・タイム。
 * 含めない: 正解画像・発話ログ・個人情報・APIキー。
 */
export function buildResultShareCanvas(payload: ResultSharePayload): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const artX = (CANVAS_W - ART_SIZE) / 2;
  const headerH = 150;
  const footerH = 72;
  canvas.width = CANVAS_W;
  canvas.height = headerH + ART_SIZE + footerH;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D が利用できません');

  ctx.fillStyle = '#f7f8fa';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#222';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText(payload.gameName, PAD, 44);

  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = '#555';
  ctx.fillText(`${payload.modeLabel} / ${payload.stageTitle}`, PAD, 76);

  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillStyle = '#222';
  ctx.fillText(`${payload.score} / 100`, PAD, 124);

  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = '#555';
  const timeLabel = `タイム ${formatElapsed(payload.elapsedMs)}`;
  const timeW = ctx.measureText(timeLabel).width;
  ctx.fillText(timeLabel, CANVAS_W - PAD - timeW, 124);

  paintArtwork(ctx, payload.shapes, artX, headerH, ART_SIZE);

  ctx.font = '500 14px system-ui, sans-serif';
  ctx.fillStyle = '#8b93a1';
  ctx.fillText("Don't draw. Just talk.", PAD, headerH + ART_SIZE + 40);

  return canvas;
}

export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG生成に失敗しました'))), 'image/png');
  });
}

/** Web Share API（対応時）またはダウンロードで保存する。外部への自動投稿はしない。 */
export async function shareOrDownloadResultPng(blob: Blob, fileName: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], fileName, { type: 'image/png' });
  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };
  if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
    try {
      await nav.share({ files: [file], title: 'Blind Canvas' });
      return 'shared';
    } catch (e: unknown) {
      // ユーザーキャンセルはダウンロードへ落とさない（AbortError）。
      if (e instanceof DOMException && e.name === 'AbortError') throw e;
      // 未対応・失敗時は保存へフォールバック
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
  return 'downloaded';
}
