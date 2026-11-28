import { describe, expect, it } from 'vitest';
import { coachRejectedCommand } from '../src/features/game/coach';

describe('coachRejectedCommand（学習・デバッグ用ヒント）', () => {
  it('複数図形を1発話に含む場合は「その〜」への言い換えを示す', () => {
    const tip = coachRejectedCommand(
      '赤い三角の右に黄色い丸を書いて',
      '図形は1つずつ指示してください',
    );
    expect(tip).toContain('その右に');
  });

  it('肌色はベージュへ誘導する', () => {
    expect(coachRejectedCommand('肌色の長方形を書いて', '認識できませんでした')).toContain('ベージュ');
  });

  it('「長方形の上に」は「その上に」へ誘導する', () => {
    const tip = coachRejectedCommand('長方形の上に赤い三角を書いて', '図形は1つずつ指示してください');
    expect(tip).toMatch(/その上に|その右に/);
  });

  it('位置だけの断片は色と図形を同じ発話に含めるよう促す', () => {
    expect(coachRejectedCommand('真ん中に', '色を指定してください（例: 赤い丸）')).toContain(
      '色と図形を同じ発話',
    );
  });
});
