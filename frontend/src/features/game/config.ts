import type { Difficulty, GameConfig, Mode } from '../../domain/drawing/types';

// REQ-GM-002: プリセットと範囲・刻み（GAME.md 3.2）。
export const DRAW_SECONDS = { min: 30, max: 180, step: 15 } as const;
export const OBSERVE_SECONDS = { min: 5, max: 60, step: 5 } as const;

export const DIFFICULTY_PRESETS: Readonly<
  Record<Difficulty, { label: string; drawSeconds: number; observeSeconds: number }>
> = {
  easy: { label: 'Easy', drawSeconds: 120, observeSeconds: 30 },
  normal: { label: 'Normal', drawSeconds: 60, observeSeconds: 15 },
  hard: { label: 'Hard', drawSeconds: 60, observeSeconds: 10 },
  expert: { label: 'Expert', drawSeconds: 45, observeSeconds: 5 },
};

export const MODE_OPTIONS: ReadonlyArray<{
  id: Mode;
  label: string;
  description: string;
}> = [
  { id: 'practice', label: 'Practice', description: '正解も作品も見える（音声操作の練習）' },
  { id: 'classic', label: 'Classic', description: '正解は見える／作品は見えない' },
  { id: 'memory', label: 'Memory', description: '最初だけ正解を見る／作品は見える' },
  { id: 'full-blind', label: 'Full Blind', description: '最初だけ正解を見る／作品は見えない' },
];

export function modeNeedsObserve(mode: Mode): boolean {
  return mode === 'memory' || mode === 'full-blind';
}

/** 描画中の表示制御（REQ-GM-001）。 */
export function playVisibility(mode: Mode): { showTarget: boolean; showArtwork: boolean } {
  switch (mode) {
    case 'practice':
      return { showTarget: true, showArtwork: true };
    case 'classic':
      return { showTarget: true, showArtwork: false };
    case 'memory':
      return { showTarget: false, showArtwork: true };
    case 'full-blind':
      return { showTarget: false, showArtwork: false };
  }
}

export function modeLabel(mode: Mode): string {
  return MODE_OPTIONS.find((m) => m.id === mode)?.label ?? mode;
}

/** 描画時間を範囲内の刻みに丸める。 */
export function normalizeDrawSeconds(seconds: number): number {
  const stepped = Math.round(seconds / DRAW_SECONDS.step) * DRAW_SECONDS.step;
  return Math.min(DRAW_SECONDS.max, Math.max(DRAW_SECONDS.min, stepped));
}

/** 観察時間を範囲内の刻みに丸める。 */
export function normalizeObserveSeconds(seconds: number): number {
  const stepped = Math.round(seconds / OBSERVE_SECONDS.step) * OBSERVE_SECONDS.step;
  return Math.min(OBSERVE_SECONDS.max, Math.max(OBSERVE_SECONDS.min, stepped));
}

/** プリセットの時間から変更されていれば Custom。ステージ難易度は変えない。 */
export function isCustom(
  difficulty: Difficulty,
  drawSeconds: number,
  options?: { mode?: Mode; observeSeconds?: number },
): boolean {
  const preset = DIFFICULTY_PRESETS[difficulty];
  if (preset.drawSeconds !== drawSeconds) return true;
  if (
    options?.mode &&
    modeNeedsObserve(options.mode) &&
    options.observeSeconds !== undefined &&
    options.observeSeconds !== preset.observeSeconds
  ) {
    return true;
  }
  return false;
}

export function createGameConfig(
  mode: Mode,
  difficulty: Difficulty,
  drawSeconds: number,
  stageId: string,
  observeSeconds = 0,
): GameConfig {
  const draw = normalizeDrawSeconds(drawSeconds);
  const observe = modeNeedsObserve(mode)
    ? normalizeObserveSeconds(
        observeSeconds > 0 ? observeSeconds : DIFFICULTY_PRESETS[difficulty].observeSeconds,
      )
    : 0;
  return {
    mode,
    stageId,
    observeSeconds: observe,
    drawSeconds: draw,
    custom: isCustom(difficulty, draw, { mode, observeSeconds: observe }),
  };
}

/** Classic 用の互換ヘルパ（すぐ遊ぶ・既存テスト）。 */
export function createClassicConfig(
  difficulty: Difficulty,
  drawSeconds: number,
  stageId: string,
): GameConfig {
  return createGameConfig('classic', difficulty, drawSeconds, stageId, 0);
}
