/**
 * 拒否された発話に対する言い方のヒント（作品・座標は出さない）。
 * プレイ中の学習・デバッグ用。推測でコマンドを実行はしない。
 */
export function coachRejectedCommand(utterance: string, message: string): string {
  const text = utterance.trim();
  const compact = text.replace(/[\s、。．,.!?！？「」『』・…~〜]/g, '');

  if (/肌色|肉色/.test(text)) {
    return '肌色は辞書にありません。「ベージュ」と言ってください（例: 真ん中にベージュの四角を描いて）';
  }

  if (
    message.includes('図形は1つずつ') ||
    message.includes('色は1つだけ') ||
    message.includes('複数の指示')
  ) {
    return '1回の発話に図形は1つだけ。句点で区切らず、「左に黒い縦の線」のように1つで言い切ってください';
  }

  if (/[の](上|下|左|右)に/.test(text) && !/その(上|下|左|右)/.test(text)) {
    return '「長方形の上に」のような指定は未対応です。直前の図形へは「その上に赤い三角形」と言ってください';
  }

  if (
    message.includes('色を指定') ||
    message.includes('図形の種類を指定') ||
    /^(真ん中に|中央に|上に|下に|左に|右に|その上に|その下に|その左に|その右に)$/.test(compact)
  ) {
    return '位置・色・図形を同じ発話に含めてください（例: 真ん中に黄色い丸／中央に赤い丸を描いて）';
  }

  if (message.includes('「その上に〜」のように位置を指定')) {
    return '相対配置は「その上に〜」「その右に〜」の形です';
  }

  if (message.includes('認識できません')) {
    if (/棒/.test(text)) {
      // 棒は線の同義語。拒否の主因はASR崩れ・途中切れ・2文つなぎ側。
      return '「棒」はそのままでOKです。1回で「左に黒い縦の棒」のように言い切ってください（途中切れ・2文つなぎは拒否）';
    }
    return '言い切れない語や2文つなぎは拒否されます。例: 「真ん中に黄色い丸」「左に黒い縦の線」「右上に水色の丸」';
  }

  return '例: 「真ん中に黄色い丸」「その上に赤い三角形」「左に黒い縦の線」「完成」';
}
