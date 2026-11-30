import { describe, expect, it } from 'vitest';
import { parseCommand, parseConfirmation } from '../src/domain/commands/parser';
import type { Command } from '../src/domain/commands/types';

const parsed = (text: string) => {
  const r = parseCommand(text);
  if (!r.ok) throw new Error(`parse failed: ${text} -> ${r.code}`);
  return r;
};
const add = (over: Partial<Extract<Command, { kind: 'add' }>>): Command => ({
  kind: 'add',
  type: 'circle',
  color: 'red',
  placement: { kind: 'absolute', position: 'center' },
  size: 'm',
  ...over,
});

describe('REQ-CM-001 追加', () => {
  it('AC-CM-001-01: 「中央に赤い丸を描いて」→ add circle red center normal', () => {
    expect(parsed('中央に赤い丸を描いて').command).toEqual(add({}));
  });

  it.each([
    ['左下に小さな青い四角', add({ type: 'rectangle', color: 'blue', placement: { kind: 'absolute', position: 'bottom-left' }, size: 's' })],
    ['右上に小さな黄色い丸', add({ color: 'yellow', placement: { kind: 'absolute', position: 'top-right' }, size: 's' })],
    ['その上に赤い三角形', add({ type: 'triangle', placement: { kind: 'relative', direction: 'up' } })],
    ['その右に黄色い丸', add({ color: 'yellow', placement: { kind: 'relative', direction: 'right' } })],
    ['その右隣に茶色の四角', add({ type: 'rectangle', color: 'brown', placement: { kind: 'relative', direction: 'right' } })],
    ['その左隣に小さな青い丸', add({ color: 'blue', size: 's', placement: { kind: 'relative', direction: 'left' } })],
    [
      '水色の四角の右隣に茶色の四角',
      add({
        type: 'rectangle',
        color: 'brown',
        placement: {
          kind: 'relative',
          direction: 'right',
          anchor: { last: false, type: 'rectangle', color: 'skyblue' },
        },
      }),
    ],
    ['右隣に黒い四角', add({ type: 'rectangle', color: 'black', placement: { kind: 'absolute', position: 'right' } })],
    ['中央に横長の緑の四角', add({ type: 'rectangle', color: 'green', aspect: 'wide' })],
    ['上に縦の黒い線', add({ type: 'line', color: 'black', placement: { kind: 'absolute', position: 'top' }, aspect: 'tall' })],
    ['中央にとても小さい水色の四角', add({ type: 'rectangle', color: 'skyblue', size: 'xs' })],
    ['えーと、右に大きなピンクの三角を描いてください。', add({ type: 'triangle', color: 'pink', placement: { kind: 'absolute', position: 'right' }, size: 'l' })],
    [
      '中央にとても大きいオレンジ色の長方形',
      add({ type: 'rectangle', color: 'orange', size: 'xl', aspect: 'wide' }),
    ],
    [
      '下に黒い長方形を描いて',
      add({
        type: 'rectangle',
        color: 'black',
        placement: { kind: 'absolute', position: 'bottom' },
        aspect: 'wide',
      }),
    ],
    ['真ん中に紫の円', add({ color: 'purple' })],
    ['下部に灰色の直線', add({ type: 'line', color: 'gray', placement: { kind: 'absolute', position: 'bottom' } })],
    // AmiVoice同音誤認識（四角→資格、丸→塩、描いて→履いて）と「丸い」余剰
    [
      '真ん中にベージュの資格を描いて',
      add({ type: 'rectangle', color: 'beige' }),
    ],
    ['灰色の塩を書いて', add({ color: 'gray' })],
    [
      '真ん中に大きいグレーの四角を履いて',
      add({ type: 'rectangle', color: 'gray', size: 'l' }),
    ],
    [
      '左に丸い青い丸を書いて',
      add({ color: 'blue', placement: { kind: 'absolute', position: 'left' } }),
    ],
    // 「大きく書いて」は追加時の大きさ（resize動詞との複合ではなく size=l）
    [
      '下に灰色の丸を大きく書いて',
      add({ color: 'gray', placement: { kind: 'absolute', position: 'bottom' }, size: 'l' }),
    ],
    [
      '下にグレーの丸を大きく描いて',
      add({ color: 'gray', placement: { kind: 'absolute', position: 'bottom' }, size: 'l' }),
    ],
    ['灰色の丸を小さく書いて', add({ color: 'gray', size: 's' })],
    ['灰色の丸を少し大きく書いて', add({ color: 'gray', size: 'l' })],
    // 位置付き＋「大きく変えて」は追加（変えてを描画の述語とみなす）
    [
      '下に灰色の丸を大きく変えて',
      add({ color: 'gray', placement: { kind: 'absolute', position: 'bottom' }, size: 'l' }),
    ],
    // AmiVoiceの説明口調（あります／です）と同義語（四角い・棒）
    ['黄色の丸が真ん中にあります。', add({ color: 'yellow' })],
    ['右上に水色の丸です。', add({ color: 'skyblue', placement: { kind: 'absolute', position: 'top-right' } })],
    ['左に黒い棒があります', add({ type: 'line', color: 'black', placement: { kind: 'absolute', position: 'left' } })],
    ['左に黒い縦の棒', add({ type: 'line', color: 'black', placement: { kind: 'absolute', position: 'left' }, aspect: 'tall' })],
    // AmiVoiceがひらがな・「色」「広い」「小さめ」で返す場合
    ['ちいさい赤い丸', add({ color: 'red', size: 's' })],
    ['おおきな青い四角', add({ type: 'rectangle', color: 'blue', size: 'l' })],
    ['真ん中に小さめの黄色い丸', add({ color: 'yellow', size: 's' })],
    ['ベージュの色の四角', add({ type: 'rectangle', color: 'beige' })],
    ['広いベージュの四角', add({ type: 'rectangle', color: 'beige', aspect: 'wide' })],
    // 名前付き相対（基準図形＋向き＋新しい図形。大きさも可）
    [
      'ベージュの四角の下にオレンジの三角',
      add({
        type: 'triangle',
        color: 'orange',
        placement: {
          kind: 'relative',
          direction: 'down',
          anchor: { last: false, type: 'rectangle', color: 'beige' },
        },
      }),
    ],
    // 末尾の「描いて／書いて」付きも同じ1命令
    [
      'ベージュの四角の上に赤い三角を描いて',
      add({
        type: 'triangle',
        color: 'red',
        placement: {
          kind: 'relative',
          direction: 'up',
          anchor: { last: false, type: 'rectangle', color: 'beige' },
        },
      }),
    ],
    [
      '四角の上に赤い三角を書いて',
      add({
        type: 'triangle',
        color: 'red',
        placement: {
          kind: 'relative',
          direction: 'up',
          anchor: { last: false, type: 'rectangle' },
        },
      }),
    ],
    [
      '小さい四角の上に大きい赤い丸',
      add({
        color: 'red',
        size: 'l',
        placement: {
          kind: 'relative',
          direction: 'up',
          anchor: { last: false, type: 'rectangle', size: 's' },
        },
      }),
    ],
    [
      'ベージュの色の四角の下にオレンジの三角がある。',
      add({
        type: 'triangle',
        color: 'orange',
        placement: {
          kind: 'relative',
          direction: 'down',
          anchor: { last: false, type: 'rectangle', color: 'beige' },
        },
      }),
    ],
  ])('%s', (text, expected) => {
    expect(parsed(text).command).toEqual(expected);
  });

  it('色なしの「四角い」は未知語ではなく色不足', () => {
    const r = parseCommand('四角い。');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('missing_field');
  });

  it('2文つなぎの棒は図形が2つとみなして拒否', () => {
    const r = parseCommand('左に黒い棒があります。縦の棒です。');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('unsupported');
  });

  it('「隣」単独は未知語として拒否する（左右が曖昧）', () => {
    const r = parseCommand('その隣に茶色の四角を書いて');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('unknown_command');
  });

  it('全角数字・全角記号を正規化する（NFKC）', () => {
    expect(parsed('中央に赤い丸を描いて！').command).toEqual(add({}));
  });

  it('位置・サイズ未指定は中央・普通とし、補ったことを返す', () => {
    const r = parsed('赤い丸');
    expect(r.command).toEqual(add({}));
    expect(r.omitted).toEqual(['placement', 'size']);
    expect(parsed('中央に赤い丸').omitted).toEqual(['size']);
    expect(parsed('その上に小さな赤い丸').omitted).toEqual([]);
  });
});

describe('REQ-CM-001 編集・終了・Undo', () => {
  it.each([
    ['最後の図形を少し左に移動', { kind: 'move', target: { last: true }, dx: -0.05, dy: 0 }],
    ['最後の図形を右に移動', { kind: 'move', target: { last: true }, dx: 0.15, dy: 0 }],
    ['赤い丸を下へ', { kind: 'move', target: { last: false, type: 'circle', color: 'red' }, dx: 0, dy: 0.15 }],
    ['最後の丸を少し小さくして', { kind: 'resize', target: { last: true, type: 'circle' }, factor: 0.8 }],
    ['最後の図形を大きくして', { kind: 'resize', target: { last: true }, factor: 1.5 }],
    ['最後の図形をちいさくして', { kind: 'resize', target: { last: true }, factor: 1 / 1.5 }],
    // 色なしの「大きく変えて」は拡大（変えて≒して）
    ['丸を大きく変えて', { kind: 'resize', target: { last: false, type: 'circle' }, factor: 1.5 }],
    ['最後の図形を大きく変えて', { kind: 'resize', target: { last: true }, factor: 1.5 }],
    ['最後の図形を青に変えて', { kind: 'recolor', target: { last: true }, color: 'blue' }],
    ['赤い丸を青に変えて', { kind: 'recolor', target: { last: false, type: 'circle', color: 'red' }, color: 'blue' }],
    ['最後の図形を消して', { kind: 'delete', target: { last: true } }],
    ['赤い丸を消して', { kind: 'delete', target: { last: false, type: 'circle', color: 'red' } }],
    ['戻す', { kind: 'undo' }],
    ['一つ戻して', { kind: 'undo' }],
    ['取り消して', { kind: 'undo' }],
    ['全部消して', { kind: 'clear' }],
    ['完成', { kind: 'finish' }],
    ['ゲーム終了', { kind: 'finish' }],
  ])('%s', (text, expected) => {
    expect(parsed(text).command).toEqual(expected);
  });

  it('大きく=1.5、小さく=1/1.5、少し=1.2/0.8', () => {
    const f = (t: string) => (parsed(t).command as { factor: number }).factor;
    expect(f('最後の丸を少し大きくして')).toBe(1.2);
    expect(f('最後の丸を小さくして')).toBeCloseTo(1 / 1.5);
  });

  it('finishは単独命令に限る（「完成したら…」では終了しない）', () => {
    expect(parseCommand('完成したら赤い丸を描いて').ok).toBe(false);
    expect(parseCommand('完成したら終了').ok).toBe(false);
  });
});

describe('REQ-CM-002 拒否（推測しない）', () => {
  it.each([
    ['青い丸を描かないで', 'unsupported'],
    ['丸を3つ描いて', 'unsupported'],
    ['赤い丸を二つ描いて', 'unsupported'],
    ['赤い丸と青い四角を描いて', 'unsupported'],
    ['中央に赤い丸、右に青い四角', 'unsupported'],
    // 色変更と拡大の同時指定は推測しない
    ['最後の図形を青に大きく変えて', 'unsupported'],
    ['大きな灰色の丸を大きく書いて', 'unsupported'],
    ['赤い円を横長にして描いて', 'unsupported'],
    ['中央に横長の赤い丸', 'unsupported'],
    ['中央に横長の赤い正方形', 'unsupported'],
    ['円を描いて', 'missing_field'],
    ['その赤い丸を描いて', 'unsupported'],
    ['こんにちは', 'unknown_command'],
    ['', 'unknown_command'],
    ['中央に丸', 'missing_field'],
    ['中央に赤を描いて', 'missing_field'],
    ['中央に赤い図形', 'missing_field'],
    ['青に変えて', 'missing_field'],
    ['最後の図形を変えて', 'missing_field'],
    ['最後の図形を移動', 'missing_field'],
    ['少し右に移動', 'missing_field'],
    ['全部', 'unsupported'],
    ['全部赤くして', 'unknown_command'],
  ])('%s → %s', (text, code) => {
    const r = parseCommand(text);
    expect(r).toMatchObject({ ok: false, code });
  });

  it('パーサーはお題やキャンバスの状態を受け取らない（引数は文字列のみ）', () => {
    expect(parseCommand.length).toBe(1);
  });
});

describe('全消去の確認応答', () => {
  it('はい/いいえのみ受理し、それ以外はnull', () => {
    expect(parseConfirmation('はい')).toBe('yes');
    expect(parseConfirmation('はい、お願いします')).toBe('yes');
    expect(parseConfirmation('いいえ')).toBe('no');
    expect(parseConfirmation('赤い丸を描いて')).toBeNull();
  });
});
