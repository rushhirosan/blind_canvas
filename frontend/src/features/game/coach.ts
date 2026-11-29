/**
 * 途中確定の断片として次発話と繋ぐ候補か（色/図形欠落の missing_field）。
 * 未知語・複数命令などは対象外（推測で繋げない）。
 */
export function isHoldableIncomplete(message: string): boolean {
  return message.includes('図形の種類を指定') || message.includes('色を指定してください');
}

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

  // 名前付き相対の途中切れ・未知語。完成形の例を示す。
  if (/の(?:[^の]{0,8})?(上|下|左|右)に/.test(text) && !/その(上|下|左|右)/.test(text)) {
    return '「ベージュの四角の下にオレンジの三角」のように、基準の図形と新しい図形を同じ発話で言い切ってください';
  }

  if (message.includes('大きさを変える図形を指定')) {
    return '大きさの変更は「最後の図形を小さくして」のように対象を付けてください。追加なら「小さい赤い丸」';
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

  if (/隣/.test(text) && !/左隣|右隣|ひだりどなり|みぎどなり/.test(text)) {
    return '「隣」だけでは左右が分かりません。「その右隣に〜」「水色の四角の左隣に〜」と言ってください';
  }

  if (message.includes('認識できません')) {
    if (/棒/.test(text)) {
      // 棒は線の同義語。拒否の主因はASR崩れ・途中切れ・2文つなぎ側。
      return '「棒」はそのままでOKです。1回で「左に黒い縦の棒」のように言い切ってください（途中切れ・2文つなぎは拒否）';
    }
    if (/木/.test(text)) {
      return '「木」は図形ではありません。幹は四角・葉は三角形などで1つずつ（例: その上に緑の大きい三角）';
    }
    return '言い切れないときは「戻して」で取り消してから言い直す。例: 「真ん中に黄色い丸」「左に青い丸を書いて」';
  }

  return '例: 「真ん中に黄色い丸」「その上に赤い三角形」「左に黒い縦の線」「完成」';
}
