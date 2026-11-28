import { err, ok, type Result } from '../result';
import { POSITIONS, type Direction, type PositionName } from './dictionary';
import type { DrawingError } from './dimensions';
import { clampCenter, fitsBounds, halfExtent, round6 } from './geometry';
import type { Shape } from './types';

type Sized = Pick<Shape, 'w' | 'h' | 'rotation'>;
export type Point = { x: number; y: number };

/** 位置辞書の座標。外接矩形がはみ出す場合は中心をクランプする（REQ-DR-002）。 */
export function placeAbsolute(dims: Sized, position: PositionName): Point {
  const p = POSITIONS[position];
  return clampCenter(dims, p.x, p.y);
}

/**
 * 直前の図形の外接矩形に接する位置（REQ-DR-002）。
 * 参照図形がない、または描画域に収まらない場合は暗黙にずらさずエラー。
 */
export function placeRelative(
  dims: Sized,
  reference: Shape | undefined,
  direction: Direction,
): Result<Point, DrawingError> {
  if (!reference) {
    return err({ code: 'no_reference', message: '参照できる直前の図形がありません' });
  }
  const ref = halfExtent(reference);
  const me = halfExtent(dims);
  const point: Point =
    direction === 'up'
      ? { x: reference.x, y: reference.y - ref.hy - me.hy }
      : direction === 'down'
        ? { x: reference.x, y: reference.y + ref.hy + me.hy }
        : direction === 'left'
          ? { x: reference.x - ref.hx - me.hx, y: reference.y }
          : { x: reference.x + ref.hx + me.hx, y: reference.y };
  const rounded = { x: round6(point.x), y: round6(point.y) };
  if (!fitsBounds({ ...dims, ...rounded })) {
    return err({ code: 'out_of_bounds', message: '描画範囲に収まらないため配置できません' });
  }
  return ok(rounded);
}
