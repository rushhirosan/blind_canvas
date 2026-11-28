import type { Shape } from './drawing/types';

/**
 * プレイヤーの作品。成功した操作ごとの直前スナップショットを history に持ち、Undoに使う。
 * お題の情報は持たない（パーサー・reducerはお題を参照しない: REQ-CM-001）。
 */
export type Artwork = {
  readonly shapes: readonly Shape[];
  readonly history: readonly (readonly Shape[])[];
  /** 図形IDの連番（削除後も再利用しない） */
  readonly nextId: number;
  /** 成功した編集操作の数（Undo・終了を除く） */
  readonly operations: number;
};

export const emptyArtwork = (): Artwork => ({ shapes: [], history: [], nextId: 1, operations: 0 });
