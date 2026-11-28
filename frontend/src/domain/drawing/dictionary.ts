// 位置・サイズ・移動量の共通辞書と上限（docs/specs/DRAWING.md 5.4, COMMANDS.md 6.2）。
export type PositionName =
  | 'center'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

export const POSITIONS: Readonly<Record<PositionName, { x: number; y: number }>> = {
  center: { x: 0.5, y: 0.5 },
  left: { x: 0.2, y: 0.5 },
  right: { x: 0.8, y: 0.5 },
  top: { x: 0.5, y: 0.2 },
  bottom: { x: 0.5, y: 0.8 },
  'top-left': { x: 0.2, y: 0.2 },
  'top-right': { x: 0.8, y: 0.2 },
  'bottom-left': { x: 0.2, y: 0.8 },
  'bottom-right': { x: 0.8, y: 0.8 },
};

export type SizePreset = 'xs' | 's' | 'm' | 'l' | 'xl';

/** とても小さい / 小さい / 普通 / 大きい / とても大きい */
export const SIZE_BASE: Readonly<Record<SizePreset, number>> = {
  xs: 0.1,
  s: 0.18,
  m: 0.3,
  l: 0.45,
  xl: 0.6,
};

export type Aspect = 'wide' | 'tall';
export type Direction = 'up' | 'down' | 'left' | 'right';

export const MOVE_SMALL = 0.05;
export const MOVE_NORMAL = 0.15;

export const SCALE_SMALL_UP = 1.2;
export const SCALE_SMALL_DOWN = 0.8;
export const SCALE_UP = 1.5;
export const SCALE_DOWN = 1 / 1.5;

export const LIMITS = {
  sizeMin: 0.05,
  sizeMax: 0.8,
  lineThickness: 0.02,
  lineThicknessMin: 0.01,
  lineThicknessMax: 0.04,
  maxShapes: 30,
  maxOperations: 100,
} as const;
