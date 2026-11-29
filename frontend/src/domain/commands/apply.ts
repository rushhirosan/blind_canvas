import type { Artwork } from '../artwork';
import { LIMITS, SIZE_BASE, type SizePreset } from '../drawing/dictionary';
import { resolveDimensions } from '../drawing/dimensions';
import { clampCenter, round6 } from '../drawing/geometry';
import { placeAbsolute, placeRelative } from '../drawing/placement';
import type { Shape } from '../drawing/types';
import { err, ok, type Result } from '../result';
import { COLOR_ADJ, SHAPE_JA } from './lexicon';
import type { EditCommand, TargetRef } from './types';

export type ApplyErrorCode =
  | 'no_target'
  | 'ambiguous_target'
  | 'no_reference'
  | 'out_of_bounds'
  | 'unsupported'
  | 'limit_exceeded'
  | 'nothing_to_undo'
  | 'nothing_to_clear';

export type ApplyError = { code: ApplyErrorCode; message: string };
export type ApplyOutcome = { artwork: Artwork; message: string };

const label = (s: Pick<Shape, 'color' | 'type'>): string => `${COLOR_ADJ[s.color]}${SHAPE_JA[s.type]}`;

const SIZE_PRESETS: readonly SizePreset[] = ['xs', 's', 'm', 'l', 'xl'];

/** 現在の寸法から最も近いサイズプリセットを推定する（横長・縦長は幾何平均で普通の辺に戻す）。 */
export function estimateSizePreset(shape: Shape): SizePreset {
  const measure = shape.type === 'line' ? shape.w : Math.sqrt(Math.max(shape.w, 1e-9) * Math.max(shape.h, 1e-9));
  let best: SizePreset = 'm';
  let bestDist = Infinity;
  for (const preset of SIZE_PRESETS) {
    const dist = Math.abs(measure - SIZE_BASE[preset]);
    if (dist < bestDist) {
      bestDist = dist;
      best = preset;
    }
  }
  return best;
}

function resolveTarget(shapes: readonly Shape[], target: TargetRef): Result<Shape, ApplyError> {
  const candidates = shapes.filter(
    (s) =>
      (!target.type || s.type === target.type) &&
      (!target.color || s.color === target.color) &&
      (!target.size || estimateSizePreset(s) === target.size),
  );
  if (candidates.length === 0) {
    return err({ code: 'no_target', message: '対象の図形が見つかりません' });
  }
  if (target.last) return ok(candidates[candidates.length - 1]!);
  if (candidates.length > 1) {
    return err({
      code: 'ambiguous_target',
      message: '対象が複数あります。「最後の図形」のように指定し直してください',
    });
  }
  return ok(candidates[0]!);
}

/** 成功した操作だけ履歴に積む。 */
function commit(artwork: Artwork, shapes: readonly Shape[], nextId: number, message: string): ApplyOutcome {
  return {
    artwork: {
      shapes,
      history: [...artwork.history, artwork.shapes],
      nextId,
      operations: artwork.operations + 1,
    },
    message,
  };
}

const replaceShape = (shapes: readonly Shape[], next: Shape): Shape[] =>
  shapes.map((s) => (s.id === next.id ? next : s));

/**
 * 作品に1つの編集命令を適用する純粋関数（REQ-CM-003, REQ-CM-004, REQ-DR-002）。
 * 失敗時は作品を変更せず、履歴にも積まない。お題は受け取らない。
 */
export function applyCommand(artwork: Artwork, command: EditCommand): Result<ApplyOutcome, ApplyError> {
  if (command.kind === 'undo') {
    const previous = artwork.history[artwork.history.length - 1];
    if (!previous) return err({ code: 'nothing_to_undo', message: '戻せる操作がありません' });
    return ok({
      artwork: { ...artwork, shapes: previous, history: artwork.history.slice(0, -1) },
      message: '1つ前に戻しました',
    });
  }

  if (artwork.operations >= LIMITS.maxOperations) {
    return err({ code: 'limit_exceeded', message: `操作は1ゲーム最大${LIMITS.maxOperations}回までです` });
  }

  switch (command.kind) {
    case 'add': {
      if (artwork.shapes.length >= LIMITS.maxShapes) {
        return err({ code: 'limit_exceeded', message: `図形は最大${LIMITS.maxShapes}個までです` });
      }
      const dims = resolveDimensions(command.type, command.size, command.aspect);
      if (!dims.ok) return err(dims.error);
      let point;
      if (command.placement.kind === 'absolute') {
        point = placeAbsolute(dims.value, command.placement.position);
      } else {
        let reference = artwork.shapes[artwork.shapes.length - 1];
        if (command.placement.anchor) {
          const anchored = resolveTarget(artwork.shapes, command.placement.anchor);
          if (!anchored.ok) return err(anchored.error);
          reference = anchored.value;
        }
        const placed = placeRelative(dims.value, reference, command.placement.direction);
        if (!placed.ok) return err(placed.error);
        point = placed.value;
      }
      const shape: Shape = {
        id: `p${artwork.nextId}`,
        type: command.type,
        color: command.color,
        ...point,
        ...dims.value,
      };
      return ok(commit(artwork, [...artwork.shapes, shape], artwork.nextId + 1, `${label(shape)}を追加しました`));
    }

    case 'move': {
      const t = resolveTarget(artwork.shapes, command.target);
      if (!t.ok) return err(t.error);
      const moved = clampCenter(t.value, t.value.x + command.dx, t.value.y + command.dy);
      const next = { ...t.value, ...moved };
      return ok(commit(artwork, replaceShape(artwork.shapes, next), artwork.nextId, `${label(next)}を移動しました`));
    }

    case 'resize': {
      const t = resolveTarget(artwork.shapes, command.target);
      if (!t.ok) return err(t.error);
      const s = t.value;
      // 線は長さ(w)だけを拡縮し、線幅(h)は固定する。
      const w = round6(s.w * command.factor);
      const h = s.type === 'line' ? s.h : round6(s.h * command.factor);
      const inRange = (v: number) => v >= LIMITS.sizeMin - 1e-9 && v <= LIMITS.sizeMax + 1e-9;
      if (!inRange(w) || (s.type !== 'line' && !inRange(h))) {
        return err({
          code: 'out_of_bounds',
          message: command.factor > 1 ? 'これ以上大きくできません' : 'これ以上小さくできません',
        });
      }
      const resized = { ...s, w, h };
      const next = { ...resized, ...clampCenter(resized, s.x, s.y) };
      return ok(commit(artwork, replaceShape(artwork.shapes, next), artwork.nextId, `${label(next)}の大きさを変えました`));
    }

    case 'recolor': {
      const t = resolveTarget(artwork.shapes, command.target);
      if (!t.ok) return err(t.error);
      const next = { ...t.value, color: command.color };
      return ok(commit(artwork, replaceShape(artwork.shapes, next), artwork.nextId, `${label(next)}にしました`));
    }

    case 'delete': {
      const t = resolveTarget(artwork.shapes, command.target);
      if (!t.ok) return err(t.error);
      return ok(
        commit(artwork, artwork.shapes.filter((s) => s.id !== t.value.id), artwork.nextId, `${label(t.value)}を消しました`),
      );
    }

    case 'clear': {
      if (artwork.shapes.length === 0) return err({ code: 'nothing_to_clear', message: '消す図形がありません' });
      return ok(commit(artwork, [], artwork.nextId, 'すべて消しました'));
    }
  }
}
