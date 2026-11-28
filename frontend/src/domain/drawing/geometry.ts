import type { Shape } from './types';

type Sized = Pick<Shape, 'w' | 'h' | 'rotation'>;

/** 浮動小数点誤差で座標が揺れないよう、図形データは小数6桁に丸める。 */
export const round6 = (n: number): number => Math.round(n * 1e6) / 1e6;

const EPS = 1e-9;

/** 回転後の外接矩形の半幅・半高（90/270度では w と h が入れ替わる）。 */
export function halfExtent(shape: Sized): { hx: number; hy: number } {
  const swap = shape.rotation === 90 || shape.rotation === 270;
  return swap ? { hx: shape.h / 2, hy: shape.w / 2 } : { hx: shape.w / 2, hy: shape.h / 2 };
}

/** 外接矩形が 0〜1 の描画域に収まる中心の範囲に x,y を丸める。 */
export function clampCenter(shape: Sized, x: number, y: number): { x: number; y: number } {
  const { hx, hy } = halfExtent(shape);
  const clamp = (v: number, half: number) => Math.min(Math.max(v, half), 1 - half);
  return { x: round6(clamp(x, hx)), y: round6(clamp(y, hy)) };
}

export function fitsBounds(shape: Sized & { x: number; y: number }): boolean {
  const { hx, hy } = halfExtent(shape);
  return (
    shape.x - hx >= -EPS && shape.x + hx <= 1 + EPS && shape.y - hy >= -EPS && shape.y + hy <= 1 + EPS
  );
}
