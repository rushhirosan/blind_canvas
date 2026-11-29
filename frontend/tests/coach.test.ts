import { describe, expect, it } from 'vitest';
import { coachRejectedCommand, isHoldableIncomplete } from '../src/features/game/coach';

describe('isHoldableIncomplete', () => {
  it('色・図形欠落の missing_field だけを断片候補にする', () => {
    expect(isHoldableIncomplete('図形の種類を指定してください（丸・四角・三角形・線）')).toBe(true);
    expect(isHoldableIncomplete('色を指定してください（例: 赤い丸）')).toBe(true);
    expect(isHoldableIncomplete('認識できませんでした。もう一度お願いします')).toBe(false);
    expect(isHoldableIncomplete('複数の指示は1回ずつ話してください')).toBe(false);
  });
});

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

  it('「隣」単独は右隣／左隣へ誘導する', () => {
    const tip = coachRejectedCommand('その隣に茶色の四角を書いて', '認識できませんでした');
    expect(tip).toContain('右隣');
    expect(tip).toContain('左隣');
  });

  it('「長方形の上に」は名前付き相対の言い切り例へ誘導する', () => {
    const tip = coachRejectedCommand(
      '長方形の上に赤い三角を書いて',
      '「その上に〜」のように位置を指定してください',
    );
    expect(tip).toContain('ベージュの四角の下に');
  });

  it('「四角の広い上に」も名前付き相対の言い切り例へ誘導する', () => {
    const tip = coachRejectedCommand(
      'ベージュの色の四角の広い上に木を大きい三角がある。',
      '認識できませんでした。もう一度お願いします',
    );
    expect(tip).toContain('同じ発話で言い切って');
  });

  it('木を含む認識失敗は図形の組み合わせへ誘導する', () => {
    const tip = coachRejectedCommand(
      '木を書いて',
      '認識できませんでした。もう一度お願いします',
    );
    expect(tip).toContain('木');
    expect(tip).toContain('三角形');
  });

  it('対象なしの小さくしてには対象の付け方を促す', () => {
    const tip = coachRejectedCommand(
      '小さくして',
      '大きさを変える図形を指定してください（例: 最後の丸を小さくして）',
    );
    expect(tip).toContain('最後の図形を小さくして');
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
