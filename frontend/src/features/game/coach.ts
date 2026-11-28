/**
 * 拒否された発話に対する言い方のヒント（作品・座標は出さない）。
 * プレイ中の学習・デバッグ用。推測でコマンドを実行はしない。
 */
export function coachRejectedCommand(utterance: string, message: string): string {
  const text = utterance.trim();

  if (/肌色|肉色/.test(text)) {
    return '肌色は辞書にありません。「ベージュ」と言ってください（例: 真ん中にベージュの四角を描いて）';
  }

  if (
    message.includes('図形は1つずつ') ||
    message.includes('色は1つだけ') ||
    message.includes('複数の指示')
  ) {
    return '1回の発話に図形は1つだけ。「赤い三角の右に黄色い丸」ではなく、先に置いてから「その右に黄色い丸」';
  }

  if (/[の](上|下|左|右)に/.test(text) && !/その(上|下|左|右)/.test(text)) {
    return '「長方形の上に」のような指定は未対応です。直前の図形へは「その上に赤い三角形」と言ってください';
  }

  if (
    message.includes('色を指定') ||
    message.includes('図形の種類を指定') ||
    /^(真ん中に|中央に|上に|下に|左に|右に|その上に|その下に|その左に|その右に)$/.test(
      text.replace(/[\s、。]/g, ''),
    )
  ) {
    return '色と図形を同じ発話に含めてください（例: 中央に赤い丸を描いて）';
  }

  if (message.includes('「その上に〜」のように位置を指定')) {
    return '相対配置は「その上に〜」「その右に〜」の形です';
  }

  if (message.includes('認識できません')) {
    return '辞書にない語は拒否されます。例: 「中央に赤い丸を描いて」「その上に青い三角形」「完成」';
  }

  return '例: 「中央に赤い丸を描いて」「その上に青い三角形」「最後の図形を少し左に移動」「完成」';
}
