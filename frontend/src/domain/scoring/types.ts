// REQ-SC-001〜003: 採点結果の型（docs/specs/SCORING.md 7.4）。
export type ScoreComponentKey = 'shape' | 'position' | 'size' | 'color' | 'rotation';

export type ScoreBreakdownItem = {
  key: ScoreComponentKey;
  label: string;
  /** 丸め前の獲得点（全要素の合計が rawScore と一致する） */
  points: number;
  max: number;
};

export type PairDetail = {
  targetId: string;
  playerId: string;
  /** 0〜1 */
  pairScore: number;
  position: number;
  size: number;
  color: number;
  rotation: number;
};

export type ScoreResult = {
  /** 表示用の整数点（0〜100） */
  score: number;
  /** 丸め前の総合点 */
  rawScore: number;
  breakdown: ScoreBreakdownItem[];
  matched: PairDetail[];
  missingTargetIds: string[];
  extraPlayerIds: string[];
  hints: string[];
};
