import type { Difficulty, Stage } from '../../domain/drawing/types';
import amusement01 from './amusement-01.json';
import animal01 from './animal-01.json';
import camp01 from './camp-01.json';
import city01 from './city-01.json';
import factory01 from './factory-01.json';
import flag01 from './flag-01.json';
import gift01 from './gift-01.json';
import harbor01 from './harbor-01.json';
import house01 from './house-01.json';
import icecream01 from './icecream-01.json';
import park01 from './park-01.json';
import robot01 from './robot-01.json';
import rocket01 from './rocket-01.json';
import ship01 from './ship-01.json';
import signal01 from './signal-01.json';
import snowman01 from './snowman-01.json';
import spacebase01 from './spacebase-01.json';
import train01 from './train-01.json';
import tree01 from './tree-01.json';
import windmill01 from './windmill-01.json';

/**
 * 公開ステージ。Easy → Normal → Hard → Expert。
 * 追加時は validateStage と再現テスト（発話列）を必須とする。発話列はプレイ画面に出さない。
 */
export const STAGES: readonly Stage[] = [
  house01,
  signal01,
  snowman01,
  tree01,
  icecream01,
  flag01,
  robot01,
  ship01,
  rocket01,
  train01,
  gift01,
  windmill01,
  amusement01,
  park01,
  harbor01,
  animal01,
  camp01,
  city01,
  spacebase01,
  factory01,
] as Stage[];

export const stagesByDifficulty = (difficulty: Difficulty): Stage[] =>
  STAGES.filter((s) => s.difficulty === difficulty);

export const findStage = (id: string): Stage | undefined => STAGES.find((s) => s.id === id);
