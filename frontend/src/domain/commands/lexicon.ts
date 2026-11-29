import type { Aspect, Direction, PositionName, SizePreset } from '../drawing/dictionary';
import type { Color, ShapeType } from '../drawing/types';
import { SCALE_DOWN, SCALE_SMALL_DOWN, SCALE_SMALL_UP, SCALE_UP } from '../drawing/dictionary';

export type Token =
  | { kind: 'center' }
  | { kind: 'corner'; position: PositionName }
  | { kind: 'dir'; dir: Direction }
  | { kind: 'shape'; type: ShapeType | 'any'; square?: boolean; defaultAspect?: Aspect }
  | { kind: 'color'; color: Color }
  | { kind: 'size'; size: SizePreset }
  | { kind: 'aspect'; aspect: Aspect }
  | { kind: 'last' }
  | { kind: 'little' }
  | { kind: 'resize'; factor: number }
  | { kind: 'op'; op: 'add' | 'move' | 'delete' | 'recolor' }
  | { kind: 'all' }
  | { kind: 'he' }
  | { kind: 'and' }
  | { kind: 'ignore' };

const entries: [string, Token][] = [];
const add = (surfaces: string[], token: Token) => {
  for (const s of surfaces) entries.push([s, token]);
};

add(['中央', '真ん中', '中心'], { kind: 'center' });
add(['左上'], { kind: 'corner', position: 'top-left' });
add(['右上'], { kind: 'corner', position: 'top-right' });
add(['左下'], { kind: 'corner', position: 'bottom-left' });
add(['右下'], { kind: 'corner', position: 'bottom-right' });
// 「右隣/左隣」は口语の相対・絶対位置。「隣」単独は左右が曖昧なので登録しない。
add(['左隣', 'ひだりどなり'], { kind: 'dir', dir: 'left' });
add(['右隣', 'みぎどなり'], { kind: 'dir', dir: 'right' });
add(['左'], { kind: 'dir', dir: 'left' });
add(['右'], { kind: 'dir', dir: 'right' });
add(['上', '上部'], { kind: 'dir', dir: 'up' });
add(['下', '下部'], { kind: 'dir', dir: 'down' });

// 「塩」は「丸」の同音誤認識（AmiVoice実発話）。ゲーム語彙外のため図形として受理する。
add(['丸', '円', 'まる', '塩'], { kind: 'shape', type: 'circle' });
// 「資格」「しかく」は「四角」の同音誤認識。四角形は長い表記を先に登録する。
add(['四角形', '四角い', '四角', '資格', 'しかく'], { kind: 'shape', type: 'rectangle' });
// 「長方形」は口语上横長を含むため、明示の縦長・横長が無ければ横長にする。
add(['長方形'], { kind: 'shape', type: 'rectangle', defaultAspect: 'wide' });
add(['正方形'], { kind: 'shape', type: 'rectangle', square: true });
add(['三角形', '三角', 'さんかく'], { kind: 'shape', type: 'triangle' });
// 「棒」は旗竿などの言い換え（線）。AmiVoiceの実発話でよく出る。
add(['直線', '線', '棒'], { kind: 'shape', type: 'line' });
add(['図形'], { kind: 'shape', type: 'any' });

const colors: [Color, string[]][] = [
  ['red', ['赤色', '赤い', '赤']],
  ['blue', ['青色', '青い', '青']],
  ['yellow', ['黄色い', '黄色', '黄']],
  ['green', ['緑色', '緑']],
  ['orange', ['オレンジ色', 'オレンジ', '橙色', '橙']],
  ['purple', ['紫色', '紫']],
  ['pink', ['ピンク色', 'ピンク', '桃色']],
  ['brown', ['茶色い', '茶色', '茶']],
  ['black', ['黒色', '黒い', '黒']],
  ['white', ['白色', '白い', '白']],
  ['gray', ['灰色', 'グレー']],
  ['beige', ['ベージュ色', 'ベージュ']],
  ['skyblue', ['水色', '空色']],
];
for (const [color, surfaces] of colors) add(surfaces, { kind: 'color', color });

// 漢字に加え、AmiVoiceがひらがなで返すことが多い表記も受理する。
add(['とても小さい', 'とても小さな', 'とてもちいさい', 'とてもちいさな'], { kind: 'size', size: 'xs' });
add(['小さい', '小さな', 'ちいさい', 'ちいさな', '小さめ', 'ちいさめ'], { kind: 'size', size: 's' });
add(['普通', '標準'], { kind: 'size', size: 'm' });
add(['大きい', '大きな', 'おおきい', 'おおきな', '大きめ', 'おおきめ'], { kind: 'size', size: 'l' });
add(['とても大きい', 'とても大きな', 'とてもおおきい', 'とてもおおきな'], { kind: 'size', size: 'xl' });

add(['横長', '横', '広い', 'ひろい'], { kind: 'aspect', aspect: 'wide' });
add(['縦長', '縦'], { kind: 'aspect', aspect: 'tall' });

add(['最後の', '最後', '直前の', 'さっきの', 'その'], { kind: 'last' });
add(['少し', 'ちょっと'], { kind: 'little' });
add(['少し大きく', 'ちょっと大きく', '少しおおきく', 'ちょっとおおきく'], {
  kind: 'resize',
  factor: SCALE_SMALL_UP,
});
add(['少し小さく', 'ちょっと小さく', '少しちいさく', 'ちょっとちいさく'], {
  kind: 'resize',
  factor: SCALE_SMALL_DOWN,
});
add(['大きく', 'おおきく'], { kind: 'resize', factor: SCALE_UP });
add(['小さく', 'ちいさく'], { kind: 'resize', factor: SCALE_DOWN });

// 「履いて」は「描いて」の誤認識（AmiVoice実発話）。
add(['描いて', '描く', '書いて', '履いて', '追加', '置いて', '作って'], { kind: 'op', op: 'add' });
add(['移動', '動かして', '動かす', 'ずらして', 'ずらす'], { kind: 'op', op: 'move' });
add(['消して', '消す', '消去', '削除', '取り除いて'], { kind: 'op', op: 'delete' });
add(['変えて', '変える', '変更', '塗って', '塗り替えて'], { kind: 'op', op: 'recolor' });
add(['全部', '全て', 'すべて', '全'], { kind: 'all' });
add(['へ'], { kind: 'he' });
add(['と'], { kind: 'and' });

// 意味を持たない語（助詞・丁寧表現・フィラー・存在の言い回し）。ここに無い未知の語は拒否する。
// 「〜があります／です」は描画命令と同じく add として扱うため、述語側は無視する。
add(
  [
    'ください', '下さい', 'お願いします', 'お願い', 'です', 'だよ', 'だ', 'して', 'に', 'を', 'の', 'で', 'は', 'が',
    'も', 'ね', 'よ', 'えーと', 'えっと', 'ええと', 'あのー', 'あの', 'えー', 'うーん', 'じゃあ', 'まず',
    '次に', 'それから', 'あります', 'ありますよ', 'あるよ', 'ある',
    // 「ベージュの色の四角」など説明口調で色名のあとに付く語。色トークン自体は別エントリ。
    '色',
    // 「丸い青い丸」など形容の重複。図形トークンは別エントリ。
    '丸い', 'まるい',
  ],
  { kind: 'ignore' },
);

/** 長い表記を優先して辞書マッチングする。 */
export const LEXICON: readonly [string, Token][] = entries.sort((a, b) => b[0].length - a[0].length);

/** 通知文用の自然な呼び名（例: 赤い丸）。 */
export const COLOR_ADJ: Readonly<Record<Color, string>> = {
  red: '赤い', blue: '青い', yellow: '黄色い', green: '緑の', orange: 'オレンジの', purple: '紫の',
  pink: 'ピンクの', brown: '茶色い', black: '黒い', white: '白い', gray: '灰色の', beige: 'ベージュの',
  skyblue: '水色の',
};

export const SHAPE_JA: Readonly<Record<ShapeType, string>> = {
  circle: '丸', rectangle: '四角', triangle: '三角形', line: '線',
};

export const UNDO_PHRASES = new Set([
  '戻す', '戻して', 'もどして', '取り消し', '取り消して', '取り消す', 'ひとつ戻して', '一つ戻して',
  '1つ戻して', '元に戻して', 'アンドゥ', 'undo',
]);
export const FINISH_PHRASES = new Set([
  '完成', '完成です', '完成しました', 'ゲーム終了', '終了', '終了です', '終わり', '終わりです',
]);
export const YES_PHRASES = new Set(['はい', 'うん', 'ok', 'オーケー']);
export const NO_PHRASES = new Set(['いいえ', 'いや', 'やめる', 'キャンセル', 'やめて']);
