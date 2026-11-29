import type { Aspect, Direction, PositionName, SizePreset } from '../drawing/dictionary';
import type { Color, ShapeType } from '../drawing/types';

// docs/specs/COMMANDS.md 6.1。
export type Placement =
  | { kind: 'absolute'; position: PositionName }
  /**
   * 参照図形の外接矩形に接する位置。
   * anchor 省略時は直前の図形（「その上に」）。指定時は色・形・大きさで一意に解決（「ベージュの四角の下に」）。
   */
  | { kind: 'relative'; direction: Direction; anchor?: TargetRef };

/**
 * 対象の参照。last=true は条件に合う最後の図形、false は条件に合う図形が一意のときだけ解決する。
 * size は追加時のプリセットに近い大きさで絞る（拡縮後は近似）。
 */
export type TargetRef = { last: boolean; type?: ShapeType; color?: Color; size?: SizePreset };

export type EditCommand =
  | {
      kind: 'add';
      type: ShapeType;
      color: Color;
      placement: Placement;
      size: SizePreset;
      aspect?: Aspect;
    }
  | { kind: 'move'; target: TargetRef; dx: number; dy: number }
  | { kind: 'resize'; target: TargetRef; factor: number }
  | { kind: 'recolor'; target: TargetRef; color: Color }
  | { kind: 'delete'; target: TargetRef }
  | { kind: 'undo' }
  | { kind: 'clear' };

export type Command = EditCommand | { kind: 'finish' };

/** パーサーが返す構文エラー。対象解決・境界エラーは reducer（applyCommand）が返す。 */
export type ParseErrorCode = 'unknown_command' | 'missing_field' | 'unsupported';

export type OmittedField = 'placement' | 'size';

export type ParseResult =
  | { ok: true; command: Command; omitted: OmittedField[] }
  | { ok: false; code: ParseErrorCode; message: string };
