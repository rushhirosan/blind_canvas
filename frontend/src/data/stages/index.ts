import type { Difficulty, Stage } from '../../domain/drawing/types';
import flag01 from './flag-01.json';
import house01 from './house-01.json';
import robot01 from './robot-01.json';
import rocket01 from './rocket-01.json';
import signal01 from './signal-01.json';
import snowman01 from './snowman-01.json';
import tree01 from './tree-01.json';

/**
 * 公開ステージ。Easy を先、Normal を後にする（設定の「お題N」はこの順）。
 * 追加時は validateStage と再現テスト（発話列）を必須とする。発話列はプレイ画面に出さない。
 */
export const STAGES: readonly Stage[] = [
  house01,
  signal01,
  snowman01,
  tree01,
  flag01,
  robot01,
  rocket01,
] as Stage[];

export const stagesByDifficulty = (difficulty: Difficulty): Stage[] =>
  STAGES.filter((s) => s.difficulty === difficulty);

export const findStage = (id: string): Stage | undefined => STAGES.find((s) => s.id === id);
