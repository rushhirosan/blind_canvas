import type { Difficulty, Stage } from '../../domain/drawing/types';
import house01 from './house-01.json';

/** 公開ステージ。追加時は validateStage と再現テスト（発話列）を必須とする。 */
export const STAGES: readonly Stage[] = [house01 as Stage];

export const stagesByDifficulty = (difficulty: Difficulty): Stage[] =>
  STAGES.filter((s) => s.difficulty === difficulty);

export const findStage = (id: string): Stage | undefined => STAGES.find((s) => s.id === id);
