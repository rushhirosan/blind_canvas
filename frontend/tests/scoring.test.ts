import { describe, expect, it } from 'vitest';
import type { Color, Shape } from '../src/domain/drawing/types';
import { maxWeightAssignment } from '../src/domain/scoring/hungarian';
import { pairComponents, pairScore } from '../src/domain/scoring/pair';
import { scoreArtwork } from '../src/domain/scoring/score';

const sh = (id: string, over: Partial<Shape> = {}): Shape => ({
  id,
  type: 'circle',
  color: 'red',
  x: 0.5,
  y: 0.5,
  w: 0.3,
  h: 0.3,
  rotation: 0,
  ...over,
});

/** 位置・色の異なる5個のお題。 */
const five = (): Shape[] => [
  sh('t1', { x: 0.2, y: 0.2 }),
  sh('t2', { type: 'rectangle', color: 'blue', x: 0.8, y: 0.2, w: 0.2, h: 0.1 }),
  sh('t3', { type: 'triangle', color: 'green', x: 0.5, y: 0.5 }),
  sh('t4', { type: 'line', color: 'black', x: 0.3, y: 0.8, w: 0.4, h: 0.02 }),
  sh('t5', { color: 'yellow', x: 0.8, y: 0.8, w: 0.18, h: 0.18 }),
];
const copy = (shapes: Shape[], prefix = 'p') => shapes.map((s, i) => ({ ...s, id: `${prefix}${i}` }));

describe('REQ-SC-001/002 採点値', () => {
  it('AC-SC-001-01: 正解5個と完全一致する作品5個は100点', () => {
    const r = scoreArtwork(five(), copy(five()));
    expect(r.score).toBe(100);
    expect(r.matched).toHaveLength(5);
    expect(r.hints[0]).toBe('正解5個中5個に対応しました');
  });

  it('AC-SC-002-01: 完全一致5個＋余剰1個は83点', () => {
    const r = scoreArtwork(five(), [...copy(five()), sh('x', { color: 'pink' })]);
    expect(r.score).toBe(83);
    expect(r.extraPlayerIds).toEqual(['x']);
    expect(r.hints).toContain('余分な図形が1個あります');
  });

  it('5個中4個が完全一致（残りなし）は80点', () => {
    const r = scoreArtwork(five(), copy(five()).slice(0, 4));
    expect(r.score).toBe(80);
    expect(r.missingTargetIds).toEqual(['t5']);
  });

  it('1個で色だけ相違は85点、異なる図形タイプは0点、空の作品は0点', () => {
    expect(scoreArtwork([sh('t')], [sh('p', { color: 'blue' })]).score).toBe(85);
    const typeMismatch = scoreArtwork([sh('t')], [sh('p', { type: 'rectangle' })]);
    expect(typeMismatch.score).toBe(0);
    expect(typeMismatch.matched).toEqual([]); // 異種ペアは対応なし
    expect(typeMismatch.missingTargetIds).toEqual(['t']);
    expect(typeMismatch.extraPlayerIds).toEqual(['p']);
    const empty = scoreArtwork(five(), []);
    expect(empty.score).toBe(0);
    expect(empty.hints).toEqual(['作品が空でした。声で図形を指示してみましょう']);
  });

  it('同じ2個の図形の配列順を交換しても100点', () => {
    const target = [sh('a', { x: 0.2, color: 'red' }), sh('b', { x: 0.8, color: 'blue' })];
    expect(scoreArtwork(target, [target[1]!, target[0]!]).score).toBe(100);
  });

  it('お題が空（n=0）は無効なステージとして例外', () => {
    expect(() => scoreArtwork([], [sh('p')])).toThrow('invalid stage');
  });

  it('位置は距離0.5で0点まで線形に減る。同じ入力は常に同じ点数', () => {
    const t = sh('t', { x: 0.25, y: 0.5 });
    const p = sh('p', { x: 0.5, y: 0.5 }); // 距離0.25 → position 0.5
    expect(pairComponents(t, p).position).toBeCloseTo(0.5);
    expect(pairScore(pairComponents(t, p))).toBeCloseTo(0.25 + 0.35 * 0.5 + 0.2 + 0.15 + 0.05);
    expect(scoreArtwork([t], [p])).toEqual(scoreArtwork([t], [p]));
  });
});

describe('REQ-SC-003 内訳と等価性', () => {
  it('AC-SC-003-01: 円は回転だけが異なっても100点で、内訳の加重和も100', () => {
    const r = scoreArtwork([sh('t')], [sh('p', { rotation: 90 })]);
    expect(r.score).toBe(100);
    expect(r.breakdown.reduce((a, b) => a + b.points, 0)).toBeCloseTo(100, 9);
  });

  it('矩形は90度回転＝幅高さ入れ替え、180度回転も同一。線は180度同一・90度は別', () => {
    const rect = sh('t', { type: 'rectangle', w: 0.4, h: 0.2 });
    expect(scoreArtwork([rect], [sh('p', { type: 'rectangle', w: 0.2, h: 0.4, rotation: 90 })]).score).toBe(100);
    expect(scoreArtwork([rect], [sh('p', { type: 'rectangle', w: 0.4, h: 0.2, rotation: 180 })]).score).toBe(100);
    const sq = sh('t', { type: 'rectangle' });
    expect(scoreArtwork([sq], [sh('p', { type: 'rectangle', rotation: 270 })]).score).toBe(100);
    const line = sh('t', { type: 'line', w: 0.4, h: 0.02 });
    expect(scoreArtwork([line], [sh('p', { type: 'line', w: 0.4, h: 0.02, rotation: 0 })]).score).toBe(100);
    expect(scoreArtwork([line], [sh('p', { type: 'line', w: 0.4, h: 0.02, rotation: 90 })]).score).toBe(95);
  });

  it('三角形は指定角度が違うと向きの5点を失う', () => {
    const tri = sh('t', { type: 'triangle' });
    expect(scoreArtwork([tri], [sh('p', { type: 'triangle', rotation: 180 })]).score).toBe(95);
  });

  it('内訳: 各要素の配点最大は 25/35/20/15/5、加重和は丸め前の総合点と一致する', () => {
    const r = scoreArtwork(five(), [
      ...copy(five()).slice(0, 3).map((s) => ({ ...s, color: 'pink' as Color, x: s.x + 0.1 })),
      sh('extra'),
    ]);
    expect(r.breakdown.map((b) => [b.key, b.max])).toEqual([
      ['shape', 25], ['position', 35], ['size', 20], ['color', 15], ['rotation', 5],
    ]);
    const sum = r.breakdown.reduce((a, b) => a + b.points, 0);
    expect(r.rawScore).toBeCloseTo(sum, 12);
    expect(r.score).toBe(Math.round(sum));
    for (const b of r.breakdown) expect(b.points).toBeLessThanOrEqual(b.max);
  });

  it('ヒントは実際のペア情報（色・位置・大きさの違い）から生成する', () => {
    const t = [sh('a', { x: 0.2 }), sh('b', { x: 0.8, color: 'blue' })];
    const p = [sh('p1', { x: 0.2, color: 'green' }), sh('p2', { x: 0.55, color: 'blue', w: 0.15, h: 0.15 })];
    const r = scoreArtwork(t, p);
    expect(r.hints).toEqual(
      expect.arrayContaining([
        '正解2個中2個に対応しました',
        '色が違う図形が1個あります',
        '位置がずれている図形が1個あります',
        '大きさが違う図形が1個あります',
      ]),
    );
  });
});

describe('最大重みマッチング（貪欲法が最適解を逃すケース）', () => {
  it('2x2: 貪欲法なら0.9だが最適は1.6', () => {
    const w = [
      [0.9, 0.8],
      [0.8, 0],
    ];
    const a = maxWeightAssignment(w);
    expect(a).toEqual([1, 0]);
    expect(w[0]![a[0]!]! + w[1]![a[1]!]!).toBeCloseTo(1.6);
  });

  it('ランダムな行列で全順列の総当たりと同じ最大値になる', () => {
    let seed = 12345;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const permutations = (n: number): number[][] =>
      n === 0 ? [[]] : permutations(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));
    for (let trial = 0; trial < 200; trial++) {
      const n = 1 + Math.floor(rnd() * 6);
      const w = Array.from({ length: n }, () => Array.from({ length: n }, () => (rnd() < 0.2 ? 0 : rnd())));
      const a = maxWeightAssignment(w);
      expect(new Set(a).size).toBe(n); // 各列は一度だけ使用
      const got = a.reduce((s, j, i) => s + w[i]![j]!, 0);
      const best = Math.max(...permutations(n).map((p) => p.reduce((s, j, i) => s + w[i]![j]!, 0)));
      expect(got).toBeCloseTo(best, 9);
    }
  });

  it('図形採点でも最適割当を使う（近い図形を取り合うケース）', () => {
    // t1,t2 の両方に近い p1 と、t1 にだけ近い p2。貪欲なら p1 が t1 を取って t2 が取り残される。
    const t = [sh('t1', { x: 0.4 }), sh('t2', { x: 0.6 })];
    const p = [sh('p1', { x: 0.42 }), sh('p2', { x: 0.2 })];
    const r = scoreArtwork(t, p);
    const best = Math.max(
      scoreArtworkPairs(t[0]!, p[0]!) + scoreArtworkPairs(t[1]!, p[1]!),
      scoreArtworkPairs(t[0]!, p[1]!) + scoreArtworkPairs(t[1]!, p[0]!),
    );
    expect(r.rawScore).toBeCloseTo((100 * best) / 2, 9);
  });
});

function scoreArtworkPairs(a: Shape, b: Shape): number {
  return pairScore(pairComponents(a, b));
}
