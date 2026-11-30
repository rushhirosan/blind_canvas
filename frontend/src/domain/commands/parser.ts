import {
  MOVE_NORMAL,
  MOVE_SMALL,
  type Direction,
  type PositionName,
  type SizePreset,
} from '../drawing/dictionary';
import type { Color, ShapeType } from '../drawing/types';
import {
  FINISH_PHRASES,
  LEXICON,
  NO_PHRASES,
  UNDO_PHRASES,
  YES_PHRASES,
  type Token,
} from './lexicon';
import type { Command, OmittedField, ParseErrorCode, ParseResult, Placement, TargetRef } from './types';

const fail = (code: ParseErrorCode, message: string): ParseResult => ({ ok: false, code, message });
const success = (command: Command, omitted: OmittedField[] = []): ParseResult => ({
  ok: true,
  command,
  omitted,
});

const UNKNOWN = '認識できませんでした。もう一度お願いします';

/** NFKC正規化し、句読点・空白を除く。 */
export function normalize(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/[\s、。，．,.!?！？「」『』・…~〜]/g, '');
}

const LEADING_FILLER = /^(えーと|えっと|ええと|あのー|あの|えー|うーん|じゃあ|まず)+/;
const TRAILING_POLITE = /(ください|下さい|お願いします|お願い)$/;

function stripFillers(text: string): string {
  return text.replace(LEADING_FILLER, '').replace(TRAILING_POLITE, '');
}

const NEGATION = /(ない|ません|なく|やめ|禁止|抜き)/;
const QUANTITY =
  /[0-9]|[一二三四五六七八九十]+[つ個枚本回]|ふたつ|みっつ|よっつ|いつつ|たくさん|いくつか|両方/;

/** 全消去確認への応答。「はい」「いいえ」以外は null（確認中は他の発話を受理しない）。 */
export function parseConfirmation(text: string): 'yes' | 'no' | null {
  const t = stripFillers(normalize(text));
  if (YES_PHRASES.has(t)) return 'yes';
  if (NO_PHRASES.has(t)) return 'no';
  return null;
}

function tokenize(text: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;
  while (i < text.length) {
    const hit = LEXICON.find(([surface]) => text.startsWith(surface, i));
    if (!hit) return null; // 未知の語は推測せず拒否する
    if (hit[1].kind !== 'ignore') tokens.push(hit[1]);
    i += hit[0].length;
  }
  return tokens;
}

const ofKind = <K extends Token['kind']>(tokens: Token[], kind: K) =>
  tokens.filter((t): t is Extract<Token, { kind: K }> => t.kind === kind);

const DIR_VECTOR: Record<Direction, [number, number]> = {
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
};

const DIR_TO_POSITION: Record<Direction, PositionName> = {
  left: 'left',
  right: 'right',
  up: 'top',
  down: 'bottom',
};

/** 「大きく書いて」等の副詞形を追加時の大きさへ写す（拡大率>1→l、それ以外→s）。 */
function resizeFactorToSize(factor: number): SizePreset {
  return factor > 1 ? 'l' : 's';
}

/** 対象参照: 最後 / 色 / 形の条件。条件が何もなければ null。 */
function buildTarget(tokens: Token[], color?: Color): TargetRef | null {
  const last = ofKind(tokens, 'last').length > 0;
  const shape = ofKind(tokens, 'shape')[0];
  const type: ShapeType | undefined = shape && shape.type !== 'any' ? shape.type : undefined;
  if (!last && !shape) return null;
  return { last, ...(type ? { type } : {}), ...(color ? { color } : {}) };
}

/**
 * 1確定発話を1命令として決定的に解析する（REQ-CM-001）。お題は参照しない。
 * 構文エラーのみ返し、対象解決・境界エラーは applyCommand が返す。
 */
export function parseCommand(input: string): ParseResult {
  const text = stripFillers(normalize(input));
  if (text === '') return fail('unknown_command', UNKNOWN);

  if (UNDO_PHRASES.has(text)) return success({ kind: 'undo' });
  if (FINISH_PHRASES.has(text)) return success({ kind: 'finish' });

  if (NEGATION.test(text)) return fail('unsupported', '否定の指示には対応していません');
  if (QUANTITY.test(text)) {
    return fail('unsupported', '数の指定には対応していません。1つずつ指示してください');
  }

  const tokens = tokenize(text);
  if (!tokens || tokens.length === 0) return fail('unknown_command', UNKNOWN);

  if (ofKind(tokens, 'and').length > 0) {
    return fail('unsupported', '複数の指示は1回ずつ話してください');
  }

  const ops = ofKind(tokens, 'op');
  const resizes = ofKind(tokens, 'resize');
  const colors = ofKind(tokens, 'color');
  const shapes = ofKind(tokens, 'shape');
  const dirs = ofKind(tokens, 'dir');
  const littles = ofKind(tokens, 'little');
  const sizesEarly = ofKind(tokens, 'size');
  const hasAll = ofKind(tokens, 'all').length > 0;
  const hasDirHe = tokens.some((t, i) => t.kind === 'dir' && tokens[i + 1]?.kind === 'he');
  const hasPosition = tokens.some((t) => t.kind === 'center' || t.kind === 'corner' || t.kind === 'dir');

  // 「大きく書いて」=追加時の大きさ。「下に〜大きく変えて」も追加。色なし「大きく変えて」=拡大。
  let impliedSize: SizePreset | undefined;
  let effectiveOps = ops;
  let effectiveResizes = resizes;
  if (resizes.length === 1 && ops.length === 1 && ops[0]!.op === 'add') {
    if (sizesEarly.length > 0) {
      return fail('unsupported', '大きさ・形の指定は1つだけにしてください');
    }
    impliedSize = resizeFactorToSize(resizes[0]!.factor);
    effectiveResizes = [];
  } else if (resizes.length === 1 && ops.length === 1 && ops[0]!.op === 'recolor') {
    const concreteShape = shapes.some((s) => s.type !== 'any');
    if (hasPosition && colors.length === 1 && concreteShape) {
      if (sizesEarly.length > 0) {
        return fail('unsupported', '大きさ・形の指定は1つだけにしてください');
      }
      impliedSize = resizeFactorToSize(resizes[0]!.factor);
      effectiveResizes = [];
      effectiveOps = [{ kind: 'op', op: 'add' }];
    } else if (colors.length === 0) {
      effectiveOps = [];
    }
  }

  const opKinds = new Set(effectiveOps.map((o) => o.op));
  if (opKinds.size + (effectiveResizes.length > 0 ? 1 : 0) > 1) {
    return fail('unsupported', '複数の指示は1回ずつ話してください');
  }

  // 全消去（確認は状態機械が行う）
  if (hasAll) {
    if (opKinds.has('delete') && tokens.every((t) => t.kind === 'all' || t.kind === 'op')) {
      return success({ kind: 'clear' });
    }
    return fail('unsupported', '「全部消して」のみ対応しています');
  }

  if (opKinds.has('delete')) {
    if (tokens.some((t) => ['size', 'aspect', 'center', 'corner', 'dir', 'little'].includes(t.kind))) {
      return fail('unsupported', UNKNOWN);
    }
    if (colors.length > 1) return fail('unsupported', '色は1つだけ指定してください');
    const target = buildTarget(tokens, colors[0]?.color);
    if (!target) return fail('missing_field', '消す図形を指定してください（例: 最後の図形を消して）');
    return success({ kind: 'delete', target });
  }

  if (opKinds.has('recolor')) {
    if (colors.length === 0) return fail('missing_field', '変更後の色を指定してください');
    if (colors.length > 2) return fail('unsupported', '色は多くても2つまで指定できます');
    const newColor = colors[colors.length - 1]!.color;
    const targetColor = colors.length === 2 ? colors[0]!.color : undefined;
    const target = buildTarget(tokens, targetColor);
    if (!target) return fail('missing_field', '色を変える図形を指定してください（例: 最後の図形を青に変えて）');
    return success({ kind: 'recolor', target, color: newColor });
  }

  if (effectiveResizes.length > 0) {
    if (effectiveResizes.length > 1) return fail('unsupported', '複数の指示は1回ずつ話してください');
    if (colors.length > 1) return fail('unsupported', '色は1つだけ指定してください');
    const target = buildTarget(tokens, colors[0]?.color);
    if (!target) return fail('missing_field', '大きさを変える図形を指定してください（例: 最後の丸を小さくして）');
    return success({ kind: 'resize', target, factor: effectiveResizes[0]!.factor });
  }

  if (opKinds.has('move') || hasDirHe) {
    if (dirs.length === 0) return fail('missing_field', '移動する向きを指定してください（上・下・左・右）');
    if (dirs.length > 1) return fail('unsupported', '移動の向きは1つだけ指定してください');
    if (ofKind(tokens, 'corner').length > 0 || ofKind(tokens, 'center').length > 0) {
      return fail('unsupported', '移動は上下左右のみ対応しています');
    }
    if (colors.length > 1) return fail('unsupported', '色は1つだけ指定してください');
    // 「その右に」のような向きだけの参照は対象にしない。図形名・最後などの指定を要求する。
    const target = buildTarget(tokens, colors[0]?.color);
    if (!target) return fail('missing_field', '移動する図形を指定してください（例: 最後の図形を右に移動）');
    const [ux, uy] = DIR_VECTOR[dirs[0]!.dir];
    const amount = littles.length > 0 ? MOVE_SMALL : MOVE_NORMAL;
    return success({ kind: 'move', target, dx: ux * amount, dy: uy * amount });
  }

  // 追加
  if (littles.length > 0) return fail('unsupported', UNKNOWN);

  // 名前付き相対: 「（大きさ?）（色?）（図形）の（上|下|左|右）に（大きさ?）（色）（図形）」
  if (shapes.length === 2) {
    const named = parseNamedRelativeAdd(tokens);
    if (named) return named;
    return fail('unsupported', '図形は1つずつ指示してください');
  }
  if (shapes.length > 1) return fail('unsupported', '図形は1つずつ指示してください');
  if (colors.length > 1) return fail('unsupported', '色は1つだけ指定してください');
  const sizes = ofKind(tokens, 'size');
  const aspects = ofKind(tokens, 'aspect');
  if (sizes.length > 1 || aspects.length > 1) return fail('unsupported', '大きさ・形の指定は1つだけにしてください');
  if (sizes.length > 0 && impliedSize) {
    return fail('unsupported', '大きさ・形の指定は1つだけにしてください');
  }
  const shape = shapes[0];
  if (!shape || shape.type === 'any') {
    return fail('missing_field', '図形の種類を指定してください（丸・四角・三角形・線）');
  }
  const color = colors[0]?.color;
  if (!color) return fail('missing_field', '色を指定してください（例: 赤い丸）');
  const aspect = aspects[0]?.aspect ?? shape.defaultAspect;
  if (shape.square && aspect) return fail('unsupported', '正方形には縦長・横長を指定できません');
  if (shape.type === 'circle' && aspect) return fail('unsupported', '丸には縦長・横長を指定できません');

  const lastIndex = tokens.findIndex((t) => t.kind === 'last');
  const relativeDir =
    lastIndex >= 0 && tokens[lastIndex + 1]?.kind === 'dir'
      ? (tokens[lastIndex + 1] as Extract<Token, { kind: 'dir' }>).dir
      : undefined;
  if (lastIndex >= 0 && relativeDir === undefined) {
    return fail('unsupported', '「その上に〜」のように位置を指定してください');
  }
  const positionTokens = tokens.filter(
    (t) => t.kind === 'center' || t.kind === 'corner' || t.kind === 'dir',
  );
  if (positionTokens.length > 1 && relativeDir === undefined) {
    return fail('unsupported', '位置は1つだけ指定してください');
  }
  if (relativeDir !== undefined && positionTokens.length > 1) {
    return fail('unsupported', '位置は1つだけ指定してください');
  }

  const omitted: OmittedField[] = [];
  let placement: Placement;
  if (relativeDir !== undefined) {
    placement = { kind: 'relative', direction: relativeDir };
  } else if (positionTokens.length === 0) {
    placement = { kind: 'absolute', position: 'center' };
    omitted.push('placement');
  } else {
    const p = positionTokens[0]!;
    const position: PositionName =
      p.kind === 'center' ? 'center' : p.kind === 'corner' ? p.position : DIR_TO_POSITION[(p as { dir: Direction }).dir];
    placement = { kind: 'absolute', position };
  }
  const size: SizePreset = sizes[0]?.size ?? impliedSize ?? 'm';
  if (sizes.length === 0 && !impliedSize) omitted.push('size');

  return success(
    {
      kind: 'add',
      type: shape.type,
      color,
      placement,
      size,
      ...(aspect ? { aspect } : {}),
    },
    omitted,
  );
}

/**
 * 「ベージュの四角の下にオレンジの三角」形式。該当しなければ null（呼び出し側が通常の複数図形拒否へ）。
 * 構文エラーだけ返し、対象の一意性は apply 側。
 */
function parseNamedRelativeAdd(tokens: Token[]): ParseResult | null {
  // 「描いて／書いて」は追加の述語として無視。移動・削除・色変更の動詞が混ざったら名前付き相対ではない。
  if (tokens.some((t) => t.kind === 'last' || t.kind === 'center' || t.kind === 'corner')) {
    return null;
  }
  const ops = ofKind(tokens, 'op');
  if (ops.some((o) => o.op !== 'add')) return null;

  const shapeIdxs: number[] = [];
  const dirIdxs: number[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i]!.kind === 'shape') shapeIdxs.push(i);
    if (tokens[i]!.kind === 'dir') dirIdxs.push(i);
  }
  if (shapeIdxs.length !== 2 || dirIdxs.length !== 1) return null;
  const dirIndex = dirIdxs[0]!;
  const leftShapeIndex = shapeIdxs[0]!;
  const rightShapeIndex = shapeIdxs[1]!;
  if (!(leftShapeIndex < dirIndex && dirIndex < rightShapeIndex)) return null;

  const left = tokens.slice(0, dirIndex);
  const right = tokens.slice(dirIndex + 1);
  const direction = (tokens[dirIndex] as Extract<Token, { kind: 'dir' }>).dir;

  if (ofKind(left, 'dir').length > 0 || ofKind(right, 'dir').length > 0) return null;
  if (ofKind(left, 'aspect').length > 0) {
    return fail('unsupported', '基準の図形には縦長・横長を付けず、「ベージュの四角の下に…」のように言ってください');
  }
  if (ofKind(left, 'shape').length !== 1 || ofKind(right, 'shape').length !== 1) return null;

  const leftColors = ofKind(left, 'color');
  const leftSizes = ofKind(left, 'size');
  const rightColors = ofKind(right, 'color');
  const rightSizes = ofKind(right, 'size');
  const rightAspects = ofKind(right, 'aspect');
  if (leftColors.length > 1 || rightColors.length > 1) {
    return fail('unsupported', '色は1つだけ指定してください');
  }
  if (leftSizes.length > 1 || rightSizes.length > 1 || rightAspects.length > 1) {
    return fail('unsupported', '大きさ・形の指定は1つだけにしてください');
  }

  const anchorShape = ofKind(left, 'shape')[0]!;
  const addShape = ofKind(right, 'shape')[0]!;
  if (anchorShape.type === 'any' || addShape.type === 'any') {
    return fail('missing_field', '図形の種類を指定してください（丸・四角・三角形・線）');
  }
  const addColor = rightColors[0]?.color;
  if (!addColor) return fail('missing_field', '色を指定してください（例: 赤い丸）');
  const aspect = rightAspects[0]?.aspect ?? addShape.defaultAspect;
  if (addShape.square && aspect) return fail('unsupported', '正方形には縦長・横長を指定できません');
  if (addShape.type === 'circle' && aspect) return fail('unsupported', '丸には縦長・横長を指定できません');

  const anchor: TargetRef = {
    last: false,
    type: anchorShape.type,
    ...(leftColors[0] ? { color: leftColors[0].color } : {}),
    ...(leftSizes[0] ? { size: leftSizes[0].size } : {}),
  };
  const omitted: OmittedField[] = [];
  const size: SizePreset = rightSizes[0]?.size ?? 'm';
  if (rightSizes.length === 0) omitted.push('size');

  return success(
    {
      kind: 'add',
      type: addShape.type,
      color: addColor,
      placement: { kind: 'relative', direction, anchor },
      size,
      ...(aspect ? { aspect } : {}),
    },
    omitted,
  );
}
