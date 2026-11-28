import { LIMITS } from './dictionary';
import { fitsBounds } from './geometry';
import { COLORS, type Difficulty, type Shape, type Stage } from './types';

const SHAPE_TYPES = ['circle', 'rectangle', 'triangle', 'line'];
const ROTATIONS = [0, 90, 180, 270];

/** 難易度ごとのお題の図形数（contracts/stage.schema.json と同じ範囲）。 */
export const SHAPE_COUNT_RANGE: Readonly<Record<Difficulty, readonly [number, number]>> = {
  easy: [3, 5],
  normal: [5, 8],
  hard: [8, 12],
  expert: [12, 15],
};

/** 描画制約の違反を日本語メッセージで返す。空配列なら有効。 */
export function validateShape(shape: Shape): string[] {
  const errors: string[] = [];
  const at = `図形 ${shape.id}`;
  if (!SHAPE_TYPES.includes(shape.type)) errors.push(`${at}: 未対応のtype`);
  if (!(COLORS as readonly string[]).includes(shape.color)) errors.push(`${at}: 未対応の色`);
  if (!ROTATIONS.includes(shape.rotation)) errors.push(`${at}: rotationは0/90/180/270のみ`);
  if (shape.type === 'line') {
    if (shape.rotation !== 0 && shape.rotation !== 90) errors.push(`${at}: 線の回転は0/90のみ`);
    if (shape.w < LIMITS.sizeMin || shape.w > LIMITS.sizeMax) errors.push(`${at}: 線の長さが範囲外`);
    if (shape.h < LIMITS.lineThicknessMin || shape.h > LIMITS.lineThicknessMax)
      errors.push(`${at}: 線幅が範囲外`);
  } else {
    for (const v of [shape.w, shape.h]) {
      if (v < LIMITS.sizeMin || v > LIMITS.sizeMax) errors.push(`${at}: サイズが範囲外`);
    }
  }
  if (shape.type === 'circle' && shape.w !== shape.h) errors.push(`${at}: 円は w=h`);
  if (!fitsBounds(shape)) errors.push(`${at}: 外接矩形が描画域外`);
  return errors;
}

export function validateStage(stage: Stage): string[] {
  const errors: string[] = [];
  const [min, max] = SHAPE_COUNT_RANGE[stage.difficulty];
  if (stage.shapes.length < min || stage.shapes.length > max) {
    errors.push(`${stage.id}: ${stage.difficulty} の図形数は${min}〜${max}個`);
  }
  const ids = new Set<string>();
  for (const shape of stage.shapes) {
    if (ids.has(shape.id)) errors.push(`${stage.id}: 図形IDが重複 ${shape.id}`);
    ids.add(shape.id);
    errors.push(...validateShape(shape).map((e) => `${stage.id}: ${e}`));
  }
  return errors;
}
