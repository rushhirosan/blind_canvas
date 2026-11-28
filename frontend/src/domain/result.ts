/** 例外ではなく値で成功・失敗を返す（失敗を黙殺しないため、呼び出し側で必ず分岐する）。 */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export const ok = <T>(value: T): { ok: true; value: T } => ({ ok: true, value });
export const err = <E>(error: E): { ok: false; error: E } => ({ ok: false, error });
