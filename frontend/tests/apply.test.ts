import { describe, expect, it } from 'vitest';
import { emptyArtwork, type Artwork } from '../src/domain/artwork';
import { applyCommand } from '../src/domain/commands/apply';
import { parseCommand } from '../src/domain/commands/parser';
import type { EditCommand } from '../src/domain/commands/types';
import { LIMITS } from '../src/domain/drawing/dictionary';
import { interpretUtterance } from '../src/features/game/interpreter';

/** 発話列を実パーサー経由で適用する。 */
function play(utterances: string[], from: Artwork = emptyArtwork()): Artwork {
  return utterances.reduce((art, text) => {
    const r = interpretUtterance(art, text);
    if (r.kind !== 'applied') throw new Error(`${text}: ${r.kind}`);
    return r.artwork;
  }, from);
}
const cmd = (text: string): EditCommand => {
  const r = parseCommand(text);
  if (!r.ok || r.command.kind === 'finish') throw new Error(text);
  return r.command;
};
const apply = (art: Artwork, text: string) => applyCommand(art, cmd(text));

describe('REQ-CM-003 追加・編集・Undo', () => {
  it('追加すると図形が作品に加わり、IDは連番', () => {
    const art = play(['中央に赤い丸', '右上に小さな青い四角']);
    expect(art.shapes.map((s) => [s.id, s.type, s.color])).toEqual([
      ['p1', 'circle', 'red'],
      ['p2', 'rectangle', 'blue'],
    ]);
    expect(art.shapes[1]).toMatchObject({ x: 0.8, y: 0.2, w: 0.18, h: 0.18 });
  });

  it('AC-CM-003-01: 図形1個の作品に追加して「戻す」と元の1個の作品に戻る', () => {
    const one = play(['中央に赤い丸']);
    const two = play(['右に青い四角'], one);
    const r = apply(two, '戻す');
    expect(r.ok && r.value.artwork.shapes).toEqual(one.shapes);
  });

  it('失敗した操作は履歴に追加しない（作品・履歴・操作数が不変）', () => {
    const art = play(['中央に赤い丸']);
    const r = apply(art, '青い四角を消して');
    expect(r).toMatchObject({ ok: false, error: { code: 'no_target' } });
    expect(art.history).toHaveLength(1);
    expect(art.operations).toBe(1);
  });

  it('Undoは履歴が尽きるとエラーで、操作数を増やさない', () => {
    expect(apply(emptyArtwork(), '戻す')).toMatchObject({ ok: false, error: { code: 'nothing_to_undo' } });
    const art = play(['中央に赤い丸', '戻す']);
    expect(art.shapes).toHaveLength(0);
    expect(art.operations).toBe(1);
  });

  it('移動・色変更・拡縮・削除・全消去がそれぞれUndoできる（スナップショット）', () => {
    const base = play(['中央に赤い丸']);
    for (const text of ['最後の図形を少し右に移動', '最後の図形を青に変えて', '最後の図形を大きくして', '最後の図形を消して', '全部消して']) {
      const after = (applyCommand(base, cmd(text)) as { ok: true; value: { artwork: Artwork } }).value.artwork;
      const undone = (applyCommand(after, { kind: 'undo' }) as { ok: true; value: { artwork: Artwork } }).value.artwork;
      expect(undone.shapes).toEqual(base.shapes);
    }
  });

  it('履歴の不変性: 適用前の作品オブジェクトは変更されない', () => {
    const art = play(['中央に赤い丸']);
    const snapshot = JSON.stringify(art);
    apply(art, '最後の図形を青に変えて');
    apply(art, '右に青い四角');
    expect(JSON.stringify(art)).toBe(snapshot);
  });

  it('移動は0.05/0.15で、描画域の端ではクランプされる', () => {
    const moved = play(['中央に赤い丸', '最後の図形を少し右に移動']);
    expect(moved.shapes[0]).toMatchObject({ x: 0.55, y: 0.5 });
    const edge = play(['右に赤い丸', '最後の図形を右に移動', '最後の図形を右に移動']);
    expect(edge.shapes[0]!.x).toBe(0.85); // 幅0.3の円は中心0.85まで
  });

  it('拡縮: 少し小さく0.8倍、線は長さだけ変わる。範囲外は拒否', () => {
    const art = play(['中央に赤い丸', '最後の丸を少し小さくして']);
    expect(art.shapes[0]).toMatchObject({ w: 0.24, h: 0.24 });
    const line = play(['中央に黒い線', '最後の線を大きくして']);
    expect(line.shapes[0]).toMatchObject({ w: 0.45, h: 0.02 });
    const tiny = play(['中央にとても小さい赤い丸', '最後の丸を小さくして']); // 0.1→0.0667
    expect(apply(tiny, '最後の丸を小さくして')).toMatchObject({ ok: false, error: { code: 'out_of_bounds' } });
    const huge = play(['中央にとても大きい赤い丸']);
    expect(apply(huge, '最後の丸を大きくして')).toMatchObject({ ok: false, error: { code: 'out_of_bounds' } });
  });

  it('拡大で外接矩形がはみ出す場合は中心をクランプする', () => {
    const art = play(['右下に赤い四角', '最後の図形を大きくして']);
    expect(art.shapes[0]).toMatchObject({ w: 0.45, x: 0.775 });
  });
});

describe('REQ-CM-002 / REQ-DR-002 対象解決と配置', () => {
  it('AC-CM-002-01: 赤い丸が2個ある状態で「赤い丸を消して」は ambiguous_target で作品は不変', () => {
    const art = play(['左に赤い丸', '右に赤い丸']);
    const r = apply(art, '赤い丸を消して');
    expect(r).toMatchObject({ ok: false, error: { code: 'ambiguous_target' } });
    expect(art.shapes).toHaveLength(2);
  });

  it('「最後の丸」は削除済みを除いた最後の円を指す', () => {
    const art = play(['左に赤い丸', '右に青い丸', '最後の丸を消して', '最後の丸を緑に変えて']);
    expect(art.shapes.map((s) => s.color)).toEqual(['green']);
  });

  it('一意なら「赤い丸」で解決できる', () => {
    const art = play(['左に赤い丸', '右に青い四角', '赤い丸を下へ']);
    expect(art.shapes[0]).toMatchObject({ x: 0.2, y: 0.65 });
  });

  it('AC-DR-002-01: 直前の図形がないときの「その上に赤い三角形」はエラーで作品は不変', () => {
    const art = emptyArtwork();
    const r = apply(art, 'その上に赤い三角形');
    expect(r).toMatchObject({ ok: false, error: { code: 'no_reference' } });
  });

  it('相対配置は直前の図形（最後に追加した図形）に接する', () => {
    const art = play(['中央にベージュの四角', 'その上に赤い三角形', 'その右に小さな黄色い丸']);
    expect(art.shapes[1]).toMatchObject({ x: 0.5, y: 0.2 });
    // 直前は三角形(中心0.5,0.2 / 半幅0.15)なので、右隣は x = 0.5+0.15+0.09
    expect(art.shapes[2]).toMatchObject({ x: 0.74, y: 0.2 });
  });

  it('名前付き相対は指定した図形を基準にし、直前以外にも置ける', () => {
    const art = play([
      '中央にベージュの四角',
      '右に青い丸',
      'ベージュの四角の下にオレンジの三角',
    ]);
    expect(art.shapes).toHaveLength(3);
    expect(art.shapes[2]).toMatchObject({ type: 'triangle', color: 'orange', x: 0.5 });
    expect(art.shapes[2]!.y).toBeGreaterThan(art.shapes[0]!.y);
  });

  it('名前付き相対で基準が複数なら曖昧として拒否する', () => {
    const art = play(['左に赤い四角', '右に赤い四角']);
    expect(apply(art, '赤い四角の上に青い丸')).toMatchObject({
      ok: false,
      error: { code: 'ambiguous_target' },
    });
  });

  it('名前付き相対で大きさ指定の基準が無いときは拒否する', () => {
    const art = play(['中央にベージュの四角']); // 普通サイズ
    expect(apply(art, '小さい四角の上に赤い丸')).toMatchObject({
      ok: false,
      error: { code: 'no_target' },
    });
  });

  it('相対配置が収まらないと拒否し、暗黙にずらさない', () => {
    const art = play(['上に赤い四角']);
    expect(apply(art, 'その上に青い四角')).toMatchObject({ ok: false, error: { code: 'out_of_bounds' } });
  });

  it('絶対配置は大きい図形を中心クランプで描画域内に収める', () => {
    const art = play(['右下にとても大きい赤い四角']);
    expect(art.shapes[0]).toMatchObject({ x: 0.7, y: 0.7 });
  });

  it('90度回転する線は縦の外接矩形でクランプされる', () => {
    const art = play(['上に縦のとても大きい黒い線']);
    expect(art.shapes[0]).toMatchObject({ rotation: 90, x: 0.5, y: 0.3 });
  });
});

describe('REQ-CM-004 上限', () => {
  it('図形は最大30個。31個目は拒否する', () => {
    let art = emptyArtwork();
    for (let i = 0; i < LIMITS.maxShapes; i++) art = play(['中央にとても小さい赤い丸'], art);
    expect(apply(art, '中央に赤い丸')).toMatchObject({ ok: false, error: { code: 'limit_exceeded' } });
  });

  it('操作は最大100回。超過は拒否するがUndoは可能', () => {
    let art = play(['中央に赤い丸']);
    for (let i = 1; i < LIMITS.maxOperations; i++) art = play(['最後の図形を少し右に移動'], art);
    expect(art.operations).toBe(100);
    expect(apply(art, '最後の図形を少し右に移動')).toMatchObject({ ok: false, error: { code: 'limit_exceeded' } });
    expect(apply(art, '戻す').ok).toBe(true);
  });
});

describe('AC-SP-001-01 mock経路（interpretUtterance）', () => {
  it('省略を補った場合は通知文に含める', () => {
    const r = interpretUtterance(emptyArtwork(), '赤い丸');
    expect(r).toMatchObject({ kind: 'applied', message: '赤い丸を追加しました（位置は中央、大きさは普通にしました）' });
  });

  it('全消去は確認待ち、空なら拒否。理解できない発話は作品を変えない', () => {
    expect(interpretUtterance(emptyArtwork(), '全部消して')).toMatchObject({ kind: 'rejected' });
    expect(interpretUtterance(play(['赤い丸']), '全部消して')).toEqual({ kind: 'confirm_clear' });
    expect(interpretUtterance(emptyArtwork(), 'あいうえお')).toEqual({
      kind: 'rejected',
      message: '認識できませんでした。もう一度お願いします',
    });
    expect(interpretUtterance(emptyArtwork(), '完成')).toEqual({ kind: 'finish' });
  });
});
