import { describe, expect, it } from 'vitest';
import {
  coachRejectedCommand,
  isHoldableIncomplete,
  looksCompleteUtterance,
  shouldAwaitStopWord,
} from '../src/features/game/coach';

describe('isHoldableIncomplete', () => {
  it('色・図形欠落の missing_field だけを断片候補にする', () => {
    expect(isHoldableIncomplete('図形の種類を指定してください（丸・四角・三角形・線）', '真ん中に')).toBe(
      true,
    );
    expect(isHoldableIncomplete('色を指定してください（例: 赤い丸）', '四角')).toBe(true);
    expect(isHoldableIncomplete('認識できませんでした。もう一度お願いします')).toBe(false);
    expect(isHoldableIncomplete('複数の指示は1回ずつ話してください')).toBe(false);
  });

  it('完成文の色欠落は断片にせず通常拒否へ回す', () => {
    expect(
      isHoldableIncomplete('色を指定してください（例: 赤い丸）', '左に縦長の線があります。'),
    ).toBe(false);
    expect(
      isHoldableIncomplete('色を指定してください（例: 赤い丸）', '左に縦長の棒を書いてください。'),
    ).toBe(false);
  });
});

describe('shouldAwaitStopWord（音声のストップワード待ち）', () => {
  const applied = { kind: 'applied' as const, artwork: null as never, message: 'ok' };

  it('音声かつ未完成の追加は待つ。書いて／ありますで確定', () => {
    expect(looksCompleteUtterance('緑の丸の')).toBe(false);
    expect(looksCompleteUtterance('緑の丸があります')).toBe(true);
    expect(shouldAwaitStopWord('voice', '緑の丸の', applied)).toBe(true);
    expect(shouldAwaitStopWord('voice', '緑の丸があります', applied)).toBe(false);
    expect(shouldAwaitStopWord('text', '緑の丸の', applied)).toBe(false);
  });

  it('描画範囲外は発話の向きに合わせたヒント', () => {
    const up = coachRejectedCommand(
      '黄色の丸の上に赤い丸があります。',
      '描画範囲に収まらないため配置できません',
    );
    expect(up).toMatch(/上方向/);
    expect(up).toMatch(/小さい/);

    const down = coachRejectedCommand(
      '黄色い丸の下に緑の丸を描いて',
      '描画範囲に収まらないため配置できません',
    );
    expect(down).toMatch(/下方向/);
    expect(down).not.toMatch(/上方向/);

    const right = coachRejectedCommand(
      'その右隣に茶色の四角を書いて',
      '描画範囲に収まらないため配置できません',
    );
    expect(right).toMatch(/右方向/);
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

  it('対象が複数のときはその上に／区別を促す', () => {
    const tip = coachRejectedCommand(
      '灰色の丸の上に小さい灰色の丸を書いて',
      '対象が複数あります。「最後の図形」のように指定し直してください',
    );
    expect(tip).toContain('その上に');
    expect(tip).not.toContain('ベージュの四角の下に');
  });

  it('最後の図形の上に〜は「その上に」へ誘導する', () => {
    const tip = coachRejectedCommand(
      '最後の図形の上に灰色の小さい丸を描いて',
      '図形は1つずつ指示してください',
    );
    expect(tip).toContain('その上に');
    expect(tip).toContain('使えません');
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
