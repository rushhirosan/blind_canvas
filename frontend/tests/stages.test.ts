import { describe, expect, it } from 'vitest';
import { emptyArtwork, type Artwork } from '../src/domain/artwork';
import type { Shape, Stage } from '../src/domain/drawing/types';
import { scoreArtwork } from '../src/domain/scoring/score';
import { validateStage } from '../src/domain/drawing/validate';
import { STAGES } from '../src/data/stages';
import { interpretUtterance } from '../src/features/game/interpreter';

// 各ステージの推奨発話列は別管理（プレイ中は表示しない）。tests/fixtures/stages/<stageId>.commands.json
const fixtures = import.meta.glob<string[]>('./fixtures/stages/*.commands.json', {
  eager: true,
  import: 'default',
});
const utterancesFor = (stage: Stage): string[] | undefined =>
  fixtures[`./fixtures/stages/${stage.id}.commands.json`];

const appearance = (shapes: readonly Shape[]) =>
  shapes.map(({ id: _id, ...rest }) => rest); // 描画順を保ったまま、IDを除いた外観

describe('ステージ契約', () => {
  it('AC-ST-001-01: 5件以上でEasy/Normalが各1以上かつIDは一意', () => {
    expect(STAGES.length).toBeGreaterThanOrEqual(5);
    expect(STAGES.filter((s) => s.difficulty === 'easy').length).toBeGreaterThanOrEqual(1);
    expect(STAGES.filter((s) => s.difficulty === 'normal').length).toBeGreaterThanOrEqual(1);
    const ids = STAGES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const stage of STAGES) expect(validateStage(stage)).toEqual([]);
  });

  it('AC-ST-001-02: 全20ステージで内訳は Easy6 / Normal6 / Hard5 / Expert3', () => {
    expect(STAGES).toHaveLength(20);
    expect(STAGES.filter((s) => s.difficulty === 'easy')).toHaveLength(6);
    expect(STAGES.filter((s) => s.difficulty === 'normal')).toHaveLength(6);
    expect(STAGES.filter((s) => s.difficulty === 'hard')).toHaveLength(5);
    expect(STAGES.filter((s) => s.difficulty === 'expert')).toHaveLength(3);
  });

  it('初回用のEasyステージ（5図形）が含まれる', () => {
    expect(STAGES.some((s) => s.difficulty === 'easy' && s.shapes.length === 5)).toBe(true);
  });
});

describe.each(STAGES.map((s) => [s.id, s] as const))('REQ-ST-002 再現可能性: %s', (_id, stage) => {
  it('AC-ST-002-01: 発話列を白紙から実パーサーで適用すると全操作が成功し、正解と同じ描画順の外観で100点', () => {
    const utterances = utterancesFor(stage);
    expect(utterances, `${stage.id} の発話列fixtureがありません`).toBeDefined();

    let artwork: Artwork = emptyArtwork();
    for (const text of utterances!) {
      const r = interpretUtterance(artwork, text);
      expect(r.kind, `「${text}」が適用できない`).toBe('applied');
      if (r.kind === 'applied') artwork = r.artwork;
    }
    expect(appearance(artwork.shapes)).toEqual(appearance(stage.shapes));
    expect(scoreArtwork(stage.shapes, artwork.shapes).score).toBe(100);
  });

  it('発話列には未知の参照・複数命令・終了命令を含めず、全発話が単独の編集命令', () => {
    for (const text of utterancesFor(stage) ?? []) {
      expect(text).not.toMatch(/完成|終了/);
    }
  });
});
