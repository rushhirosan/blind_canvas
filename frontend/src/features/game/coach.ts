import {
  FINISH_PHRASES,
  NO_PHRASES,
  UNDO_PHRASES,
  YES_PHRASES,
} from '../../domain/commands/lexicon';
import type { InputMode, Interpretation } from './types';

const normalizeUtterance = (utterance: string): string =>
  utterance
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s、。．,.!?！？「」『』・…~〜]/g, '');

/**
 * 述語・依頼・編集語尾で言い切った完成文か。
 * AmiVoiceの途中確定では、未完成なら次 final まで待って連結する。
 */
export function looksCompleteUtterance(utterance: string): boolean {
  const t = normalizeUtterance(utterance);
  if (t === '') return false;
  if (UNDO_PHRASES.has(t) || FINISH_PHRASES.has(t) || YES_PHRASES.has(t) || NO_PHRASES.has(t)) {
    return true;
  }
  if (/^(全部|全て|すべて)消して$/.test(t)) return true;
  return /(ありますよ|あります|あるよ|ある|です|だよ|描いて|描く|書いて|ください|下さい|お願いします|お願い|して|しろ|へ)$/.test(
    t,
  );
}

/**
 * 音声モードで、パース成功でもストップワード待ちにするか。
 * テキスト入力は従来どおり即時適用。finish/confirm は outcome 側で即時。
 */
export function shouldAwaitStopWord(
  inputMode: InputMode,
  utterance: string,
  outcome: Interpretation,
): boolean {
  if (inputMode !== 'voice') return false;
  if (outcome.kind !== 'applied') return false;
  if (looksCompleteUtterance(utterance)) return false;
  return utterance.trim().length <= 40;
}

/**
 * 途中確定の断片として次発話と繋ぐ候補か（色/図形欠落の missing_field）。
 * 未知語・複数命令・完成文は対象外（推測で繋げない／色欠落は拒否で伝える）。
 */
export function isHoldableIncomplete(message: string, utterance = ''): boolean {
  if (!(message.includes('図形の種類を指定') || message.includes('色を指定してください'))) {
    return false;
  }
  if (utterance !== '' && looksCompleteUtterance(utterance)) return false;
  return true;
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

  // 同色・同種が複数あるときの相対追加
  if (message.includes('対象が複数') || message.includes('ambiguous')) {
    return '同じ色・形が複数あります。直前なら「その上に小さい灰色の丸」、名前で区別するなら色や大きさを変えてください';
  }

  // 「最後の図形の上に〜」は未対応。短い形へ誘導する。
  if (
    message.includes('図形は1つずつ') &&
    /最後の(?:図形)?の(?:上|下|左|右|右隣|左隣)に/.test(compact)
  ) {
    return '「最後の図形の上に」は使えません。直前の図形へは「その上に小さい灰色の丸を描いて」と言ってください';
  }

  if (
    message.includes('図形は1つずつ') ||
    message.includes('色は1つだけ') ||
    message.includes('複数の指示')
  ) {
    return '1回の発話に図形は1つだけ。句点で区切らず、「左に黒い縦の線」のように1つで言い切ってください';
  }

  if (message.includes('描画範囲')) {
    // 発話の向きから空き不足の方向を推定（座標は出さない）。
    if (/右隣|みぎどなり|その右|の右に/.test(text)) {
      return '右方向に空きがありません。もっと小さい図形にするか、左寄り／中央から置き直してください';
    }
    if (/左隣|ひだりどなり|その左|の左に/.test(text)) {
      return '左方向に空きがありません。もっと小さい図形にするか、右寄り／中央から置き直してください';
    }
    if (/その下|の下に|下部に|^下に/.test(text)) {
      return '下方向に空きがありません。下から小さい図形を積み直すか、「小さい〜」でサイズを下げてください（例: 下に小さな緑の丸→その上に小さな黄色い丸）';
    }
    if (/その上|の上に|上部に|^上に/.test(text)) {
      return '上方向に空きがありません。下から小さい図形を積むか、「その上に小さい〜」でサイズを下げてください（例: 下に緑の丸→その上に小さい黄色い丸→その上に小さい赤い丸）';
    }
    return '描画範囲に収まりません。小さい図形にするか、端から積み直してください（例: 下に小さな緑の丸→その上に小さな黄色い丸）';
  }

  // 名前付き相対の途中切れ・未知語。完成形の例を示す（ambiguous は上で処理済み）。
  if (
    /の(?:[^の]{0,8})?(上|下|左|右|右隣|左隣)に/.test(text) &&
    !/その(上|下|左|右|右隣|左隣)/.test(text) &&
    !/最後の/.test(text)
  ) {
    return '「ベージュの四角の下にオレンジの三角」のように、基準の図形と新しい図形を同じ発話で言い切ってください。直前なら「その上に〜」';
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
