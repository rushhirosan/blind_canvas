import type { Shape } from '../drawing/types';
import { maxWeightAssignment } from './hungarian';
import { pairComponents, pairScore, WEIGHTS, type PairComponents } from './pair';
import type { PairDetail, ScoreBreakdownItem, ScoreComponentKey, ScoreResult } from './types';

const LABELS: Record<ScoreComponentKey, string> = {
  shape: '図形の一致',
  position: '位置',
  size: 'サイズ',
  color: '色',
  rotation: '向き',
};
const KEYS: ScoreComponentKey[] = ['shape', 'position', 'size', 'color', 'rotation'];

const HINT_THRESHOLD = 0.8;

/**
 * 決定的な採点（REQ-SC-001〜003）。画像認識は使わず、図形データを最大重み二部マッチングで比較する。
 * score = round(100 * W / max(n, m))。お題の図形数 n=0 は無効なステージとして例外にする。
 */
export function scoreArtwork(target: readonly Shape[], player: readonly Shape[]): ScoreResult {
  const n = target.length;
  const m = player.length;
  if (n === 0) throw new Error('invalid stage: target has no shapes');
  const size = Math.max(n, m); // 欠落・余剰は分母で自然に減点される

  const components: PairComponents[][] = target.map((t) => player.map((p) => pairComponents(t, p)));
  // 0点のダミーで max(n,m) 次の正方行列にする
  const weights = Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => (i < n && j < m ? pairScore(components[i]![j]!) : 0)),
  );
  const assignment = size > 0 ? maxWeightAssignment(weights) : [];

  const matched: PairDetail[] = [];
  const matchedTargets = new Set<number>();
  const matchedPlayers = new Set<number>();
  const sums: Record<ScoreComponentKey, number> = { shape: 0, position: 0, size: 0, color: 0, rotation: 0 };
  target.forEach((t, i) => {
    const j = assignment[i]!;
    if (j < 0 || j >= m) return;
    const c = components[i]![j]!;
    if (c.shape === 0) return; // 異種ペアは0点: 対応なしとして扱う
    matched.push({
      targetId: t.id,
      playerId: player[j]!.id,
      pairScore: pairScore(c),
      position: c.position,
      size: c.size,
      color: c.color,
      rotation: c.rotation,
    });
    matchedTargets.add(i);
    matchedPlayers.add(j);
    for (const k of KEYS) sums[k] += c[k];
  });

  const breakdown: ScoreBreakdownItem[] = KEYS.map((key) => ({
    key,
    label: LABELS[key],
    points: (WEIGHTS[key] * sums[key]) / size,
    max: WEIGHTS[key],
  }));
  // 内訳の加重和を丸め前の総合点とする（内訳と総合点が必ず一致）
  const rawScore = breakdown.reduce((total, item) => total + item.points, 0);

  const missingTargetIds = target.filter((_, i) => !matchedTargets.has(i)).map((t) => t.id);
  const extraPlayerIds = player.filter((_, j) => !matchedPlayers.has(j)).map((p) => p.id);

  return {
    score: Math.round(rawScore),
    rawScore,
    breakdown,
    matched,
    missingTargetIds,
    extraPlayerIds,
    hints: buildHints(n, m, matched, missingTargetIds.length, extraPlayerIds.length),
  };
}

function buildHints(n: number, m: number, matched: PairDetail[], missing: number, extra: number): string[] {
  if (m === 0) return ['作品が空でした。声で図形を指示してみましょう'];
  const hints = [`正解${n}個中${matched.length}個に対応しました`];
  if (missing > 0) hints.push(`再現できていない図形が${missing}個あります`);
  if (extra > 0) hints.push(`余分な図形が${extra}個あります`);
  const off = (pick: (d: PairDetail) => number) => matched.filter((d) => pick(d) < HINT_THRESHOLD).length;
  const colorWrong = matched.filter((d) => d.color === 0).length;
  if (colorWrong > 0) hints.push(`色が違う図形が${colorWrong}個あります`);
  const posOff = off((d) => d.position);
  if (posOff > 0) hints.push(`位置がずれている図形が${posOff}個あります`);
  const sizeOff = off((d) => d.size);
  if (sizeOff > 0) hints.push(`大きさが違う図形が${sizeOff}個あります`);
  return hints;
}
