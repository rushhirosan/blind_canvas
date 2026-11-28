import type { Shape } from '../drawing/types';

/** 配点（SCORING.md 7.4）。合計100。 */
export const WEIGHTS = { shape: 25, position: 35, size: 20, color: 15, rotation: 5 } as const;

type Look = Pick<Shape, 'w' | 'h' | 'rotation'>;

/**
 * 見た目が等価な向きを同じ表現にする（REQ-SC-003）。
 * 円は回転なし、矩形（正方形含む）は90度回転を幅高さの入れ替えで吸収、
 * 線は180度を同一視（0/90のみ）、三角形は指定角度そのまま。
 */
export function canonicalLook(shape: Pick<Shape, 'type'> & Look): Look {
  switch (shape.type) {
    case 'circle':
      return { w: shape.w, h: shape.h, rotation: 0 };
    case 'rectangle': {
      const swap = shape.rotation === 90 || shape.rotation === 270;
      return swap ? { w: shape.h, h: shape.w, rotation: 0 } : { w: shape.w, h: shape.h, rotation: 0 };
    }
    case 'line':
      return { w: shape.w, h: shape.h, rotation: shape.rotation === 90 || shape.rotation === 270 ? 90 : 0 };
    case 'triangle':
      return { w: shape.w, h: shape.h, rotation: shape.rotation };
  }
}

export type PairComponents = {
  /** 同じtypeなら1、異なれば0（異種ペアは全要素0） */
  shape: number;
  position: number;
  size: number;
  color: number;
  rotation: number;
};

const ZERO: PairComponents = { shape: 0, position: 0, size: 0, color: 0, rotation: 0 };

/** 図形ペアの一致度。各要素は0〜1。異種は全要素0。 */
export function pairComponents(target: Shape, player: Shape): PairComponents {
  if (target.type !== player.type) return ZERO;
  const t = canonicalLook(target);
  const p = canonicalLook(player);
  const position = Math.max(0, 1 - Math.hypot(target.x - player.x, target.y - player.y) / 0.5);
  const size = (Math.min(t.w, p.w) / Math.max(t.w, p.w) + Math.min(t.h, p.h) / Math.max(t.h, p.h)) / 2;
  return {
    shape: 1,
    position,
    size,
    color: target.color === player.color ? 1 : 0,
    rotation: t.rotation === p.rotation ? 1 : 0,
  };
}

/** 0〜1 の総合一致度。 */
export function pairScore(c: PairComponents): number {
  return (
    (WEIGHTS.shape * c.shape +
      WEIGHTS.position * c.position +
      WEIGHTS.size * c.size +
      WEIGHTS.color * c.color +
      WEIGHTS.rotation * c.rotation) /
    100
  );
}

