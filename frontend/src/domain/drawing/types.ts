// REQ-DR-001: 描画モデルの型（docs/specs/DRAWING.md 5.2）。座標は0〜1の正規化値。
export type ShapeType = 'circle' | 'rectangle' | 'triangle' | 'line';

export const COLORS = [
  'red',
  'blue',
  'yellow',
  'green',
  'orange',
  'purple',
  'pink',
  'brown',
  'black',
  'white',
  'gray',
  'beige',
  'skyblue',
] as const;
export type Color = (typeof COLORS)[number];

export type Rotation = 0 | 90 | 180 | 270;

export type Shape = {
  id: string;
  type: ShapeType;
  color: Color;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: Rotation;
};

export type Difficulty = 'easy' | 'normal' | 'hard' | 'expert';

export type Stage = {
  id: string;
  title: string;
  difficulty: Difficulty;
  /** 配列順 = 描画順 */
  shapes: Shape[];
};

export type Mode = 'practice' | 'classic' | 'memory' | 'full-blind';

export type GameConfig = {
  mode: Mode;
  stageId: string;
  observeSeconds: number;
  drawSeconds: number;
  custom: boolean;
};

/** 固定カラーパレット（DRAWING.md 5.3）。 */
export const PALETTE: Readonly<Record<Color, string>> = {
  red: '#E5484D',
  blue: '#3979D8',
  yellow: '#F4CA45',
  green: '#51A46B',
  orange: '#F28C45',
  purple: '#9671C7',
  pink: '#E887B3',
  brown: '#895D43',
  black: '#222222',
  white: '#FFFFFF',
  gray: '#9299A1',
  beige: '#E5C5A1',
  skyblue: '#8CC9E8',
};
