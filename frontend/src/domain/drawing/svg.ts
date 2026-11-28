import { PALETTE, type Shape } from './types';

/** お題・作品で共通の描画記述。SVG viewBox は 0 0 1000 1000。 */
export const VIEW_BOX_SIZE = 1000;

export type SvgPrimitive =
  | { tag: 'circle'; cx: number; cy: number; r: number; fill: string }
  | {
      tag: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      fill: string;
      transform?: string;
    }
  | { tag: 'polygon'; points: string; fill: string; transform?: string };

const s = (n: number): number => Math.round(n * VIEW_BOX_SIZE * 1e6) / 1e6;

/** 正規化座標(0〜1)をSVGプリミティブへ変換する（REQ-DR-001）。 */
export function shapeToSvg(shape: Shape): SvgPrimitive {
  const fill = PALETTE[shape.color];
  const cx = s(shape.x);
  const cy = s(shape.y);
  const w = s(shape.w);
  const h = s(shape.h);
  const transform = shape.rotation === 0 ? undefined : `rotate(${shape.rotation} ${cx} ${cy})`;

  if (shape.type === 'circle') {
    return { tag: 'circle', cx, cy, r: w / 2, fill };
  }
  if (shape.type === 'triangle') {
    // 正面上向きの二等辺三角形。頂点は上辺中央、底辺は下。
    const points = `${cx},${cy - h / 2} ${cx - w / 2},${cy + h / 2} ${cx + w / 2},${cy + h / 2}`;
    return { tag: 'polygon', points, fill, ...(transform ? { transform } : {}) };
  }
  // rectangle / line: 中心基準の矩形（線は h が線幅）
  return {
    tag: 'rect',
    x: cx - w / 2,
    y: cy - h / 2,
    width: w,
    height: h,
    fill,
    ...(transform ? { transform } : {}),
  };
}
