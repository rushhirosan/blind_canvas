import { err, ok, type Result } from '../result';
import { LIMITS, SIZE_BASE, type Aspect, type SizePreset } from './dictionary';
import { round6 } from './geometry';
import type { Rotation, Shape, ShapeType } from './types';

export type DrawingError = {
  code: 'unsupported' | 'out_of_bounds' | 'no_reference';
  message: string;
};

export type ShapeDimensions = Pick<Shape, 'w' | 'h' | 'rotation'>;

/**
 * サイズ辞書から幅・高さ・回転を決める（位置は含まない）。
 * - 円は w=h。縦横の指定は不可。
 * - 線は w=長さ、h=線幅(固定)。「縦」は90度回転、「横」は0度。
 * - 矩形・三角形は「横長」で w×1.4,h×0.7、「縦長」で逆。
 */
export function resolveDimensions(
  type: ShapeType,
  size: SizePreset,
  aspect?: Aspect,
  rotation: Rotation = 0,
): Result<ShapeDimensions, DrawingError> {
  const base = SIZE_BASE[size];
  if (type === 'circle') {
    if (aspect) return err({ code: 'unsupported', message: '丸には縦長・横長を指定できません' });
    return ok({ w: base, h: base, rotation });
  }
  if (type === 'line') {
    const lineRotation: Rotation = aspect === 'tall' ? 90 : 0;
    return ok({ w: base, h: LIMITS.lineThickness, rotation: lineRotation });
  }
  const w = aspect === 'wide' ? base * 1.4 : aspect === 'tall' ? base * 0.7 : base;
  const h = aspect === 'wide' ? base * 0.7 : aspect === 'tall' ? base * 1.4 : base;
  const dims = { w: round6(w), h: round6(h), rotation };
  if (dims.w > LIMITS.sizeMax || dims.h > LIMITS.sizeMax) {
    return err({ code: 'out_of_bounds', message: '図形が大きすぎます（最大0.8まで）' });
  }
  return ok(dims);
}
