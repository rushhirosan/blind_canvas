import { describe, expect, it } from 'vitest';
import { coachRejectedCommand } from '../src/features/game/coach';

describe('coachRejectedCommand（学習・デバッグ用ヒント）', () => {
  it('複数図形を1発話に含む場合は1つずつ言い切るよう促す', () => {
    const tip = coachRejectedCommand(
      '左に黒い棒があります。縦の棒です。',
      '図形は1つずつ指示してください',
    );
    expect(tip).toContain('1つ');
  });

  it('肌色はベージュへ誘導する', () => {
    expect(coachRejectedCommand('肌色の長方形を書いて', '認識できませんでした')).toContain('ベージュ');
  });

  it('「長方形の上に」は「その上に」へ誘導する', () => {
    const tip = coachRejectedCommand(
      '長方形の上に赤い三角を書いて',
      '「その上に〜」のように位置を指定してください',
    );
    expect(tip).toContain('その上に');
  });

  it('位置だけの断片は色と図形を同じ発話に含めるよう促す', () => {
    expect(coachRejectedCommand('真ん中に', '図形の種類を指定してください（丸・四角・三角形・線）')).toContain(
      '位置・色・図形',
    );
  });

  it('棒を含む認識失敗では棒→線へ誘導せず言い切りを促す', () => {
    const tip = coachRejectedCommand(
      '黒い棒がいて、縦長の棒を書いて、',
      '認識できませんでした。もう一度お願いします',
    );
    expect(tip).toContain('棒');
    expect(tip).toContain('そのままでOK');
    expect(tip).not.toMatch(/棒」は「線」/);
  });
});
