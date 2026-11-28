import type { Difficulty, GameConfig } from '../../domain/drawing/types';

// REQ-GM-002: プリセットと範囲・刻み（GAME.md 3.2）。
export const DRAW_SECONDS = { min: 30, max: 180, step: 15 } as const;

export const DIFFICULTY_PRESETS: Readonly<
  Record<Difficulty, { label: string; drawSeconds: number }>
> = {
  easy: { label: 'Easy', drawSeconds: 120 },
  normal: { label: 'Normal', drawSeconds: 60 },
  hard: { label: 'Hard', drawSeconds: 60 },
  expert: { label: 'Expert', drawSeconds: 45 },
};

/** 描画時間を範囲内の刻みに丸める。 */
export function normalizeDrawSeconds(seconds: number): number {
  const stepped = Math.round(seconds / DRAW_SECONDS.step) * DRAW_SECONDS.step;
  return Math.min(DRAW_SECONDS.max, Math.max(DRAW_SECONDS.min, stepped));
}

/** プリセットの時間から変更されていれば Custom。ステージの難易度は変えない。 */
export function isCustom(difficulty: Difficulty, drawSeconds: number): boolean {
  return DIFFICULTY_PRESETS[difficulty].drawSeconds !== drawSeconds;
}

export function createClassicConfig(
  difficulty: Difficulty,
  drawSeconds: number,
  stageId: string,
): GameConfig {
  const seconds = normalizeDrawSeconds(drawSeconds);
  return {
    mode: 'classic',
    stageId,
    observeSeconds: 0,
    drawSeconds: seconds,
    custom: isCustom(difficulty, seconds),
  };
}
