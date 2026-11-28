import type { Artwork } from '../../domain/artwork';
import { applyCommand } from '../../domain/commands/apply';
import { parseCommand } from '../../domain/commands/parser';
import type { OmittedField } from '../../domain/commands/types';
import type { Interpretation } from './types';

const OMITTED_NOTE: Record<OmittedField, string> = { placement: '位置は中央', size: '大きさは普通' };

/** 確定発話1つを解析して作品へ適用する。お題は参照しない。 */
export function interpretUtterance(artwork: Artwork, text: string): Interpretation {
  const parsed = parseCommand(text);
  if (!parsed.ok) return { kind: 'rejected', message: parsed.message };
  const { command, omitted } = parsed;
  if (command.kind === 'finish') return { kind: 'finish' };
  if (command.kind === 'clear') {
    return artwork.shapes.length === 0
      ? { kind: 'rejected', message: '消す図形がありません' }
      : { kind: 'confirm_clear' };
  }
  const result = applyCommand(artwork, command);
  if (!result.ok) return { kind: 'rejected', message: result.error.message };
  // 省略を補った場合は通知する（COMMANDS.md 6.2）
  const note = omitted.length > 0 ? `（${omitted.map((o) => OMITTED_NOTE[o]).join('、')}にしました）` : '';
  return { kind: 'applied', artwork: result.value.artwork, message: result.value.message + note };
}

/** 確認後の全消去。 */
export function clearArtwork(artwork: Artwork): Interpretation {
  const result = applyCommand(artwork, { kind: 'clear' });
  return result.ok
    ? { kind: 'applied', artwork: result.value.artwork, message: result.value.message }
    : { kind: 'rejected', message: result.error.message };
}
