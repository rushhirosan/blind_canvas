/**
 * 発話列fixtureからステージJSONを生成する（create-stage手順）。
 * 使い方: cd frontend && npx vite-node scripts/build-stages-from-commands.mts
 *
 * 設計方針（シルエット）:
 * - 主題の塊を「その上に／名前付き相対」で積み、キャンバス四隅の装飾丸を減らす
 * - 見た目が題名と食い違う配置（顔っぽい箱、マイクっぽい車輪など）を避ける
 * - 難易度の図形数レンジを守る（easy 3–5 / normal 5–8 / hard 8–12 / expert 12–15）
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { emptyArtwork, type Artwork } from '../src/domain/artwork';
import type { Difficulty, Shape, Stage } from '../src/domain/drawing/types';
import { validateStage } from '../src/domain/drawing/validate';
import { interpretUtterance } from '../src/features/game/interpreter';
import { scoreArtwork } from '../src/domain/scoring/score';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

type Spec = { id: string; title: string; difficulty: Difficulty; utterances: string[] };

const SPECS: Spec[] = [
  // —— Easy ——
  {
    id: 'house-01',
    title: '赤い屋根の家',
    difficulty: 'easy',
    utterances: [
      '下にベージュの四角を描いて',
      'その上に赤い三角形',
      '右上に小さな黄色い丸',
      'ベージュの四角の左にとても小さい水色の四角',
      'ベージュの四角の右にとても小さい茶色の四角',
    ],
  },
  {
    id: 'signal-01',
    title: '信号機',
    difficulty: 'easy',
    utterances: [
      '中央に大きい縦長の灰色の四角を描いて',
      '上に小さな赤い丸を描いて',
      'その下に小さな黄色い丸',
      'その下に小さな緑の丸',
      'その下に黒い縦の線',
    ],
  },
  {
    id: 'snowman-01',
    title: '雪だるま',
    difficulty: 'easy',
    utterances: [
      '下に大きな白い丸を描いて',
      'その上に白い丸',
      'その上に小さな白い丸',
      '小さな白い丸の右にとても小さいオレンジの三角形',
      '左上に小さな水色の丸',
    ],
  },
  {
    id: 'tree-01',
    title: '木と太陽',
    difficulty: 'easy',
    utterances: [
      '下に小さな茶色の縦長の四角を描いて',
      'その上に緑の三角形',
      'その上に小さな緑の三角形',
      '右上に黄色い丸',
      '左上に小さな水色の丸',
    ],
  },
  {
    id: 'icecream-01',
    title: 'アイスクリーム',
    difficulty: 'easy',
    utterances: [
      '下に茶色の三角形を描いて',
      'その上にピンクの丸',
      'その上に小さな赤い丸',
      '右上に小さな黄色い丸',
    ],
  },
  {
    id: 'flag-01',
    title: '旗',
    difficulty: 'easy',
    utterances: [
      '左に大きな黒い縦の線を描いて',
      'その右に大きな赤い横長の四角',
      '真ん中に小さな黄色い丸',
      '右上に小さな水色の丸',
    ],
  },

  // —— Normal ——
  {
    id: 'robot-01',
    title: 'ロボットの顔',
    difficulty: 'normal',
    utterances: [
      '真ん中に大きい灰色の四角を描いて',
      '灰色の四角の左に小さな青い丸',
      '灰色の四角の右に小さな青い丸',
      '灰色の四角の上に小さな赤い丸',
      '灰色の四角の下に黒い横長の四角',
      '真ん中にとても小さい黄色い丸',
    ],
  },
  {
    id: 'ship-01',
    title: '船',
    difficulty: 'normal',
    utterances: [
      '下に大きい青い横長の四角を描いて',
      'その上に小さなベージュの横長の四角',
      'その上に黒い縦の線',
      '黒い線の左に大きな白い三角形',
      '黒い線の右にとても小さい赤い三角形',
    ],
  },
  {
    id: 'rocket-01',
    title: 'ロケット',
    difficulty: 'normal',
    utterances: [
      '真ん中にベージュの縦長の四角を描いて',
      'その上に小さな赤い三角形',
      'ベージュの四角の下に小さなオレンジの三角形',
      '真ん中にとても小さい水色の丸',
      '右上に小さな黄色い丸',
      '左上に小さな青い丸',
    ],
  },
  {
    id: 'train-01',
    title: '電車',
    difficulty: 'normal',
    utterances: [
      '左に灰色の横長の四角を描いて',
      'その上に小さな水色の四角',
      '右に灰色の横長の四角',
      'その上に小さな黄色い四角',
      '左下に小さな黒い丸',
      '右下に小さな黒い丸',
      '左にとても小さい赤い丸',
    ],
  },
  {
    id: 'gift-01',
    title: 'プレゼント箱',
    difficulty: 'normal',
    utterances: [
      '下に大きい赤い四角を描いて',
      'その上に黄色い横の線',
      '真ん中に黄色い縦の線',
      'その上に小さなピンクの三角形',
      'ピンクの三角形の左にとても小さいピンクの丸',
      'ピンクの三角形の右にとても小さいピンクの丸',
    ],
  },
  {
    id: 'windmill-01',
    title: '風車',
    difficulty: 'normal',
    utterances: [
      '下に茶色の縦長の四角を描いて',
      'その上に大きな灰色の丸',
      '上に赤い横の線',
      '上に青い縦の線',
      '右上に小さな黄色い三角形',
      '下にとても小さい緑の四角',
    ],
  },

  // —— Hard ——
  {
    id: 'amusement-01',
    title: '遊園地',
    difficulty: 'hard',
    utterances: [
      '下に緑の横長の四角を描いて',
      '真ん中に大きな黄色い丸',
      '真ん中にとても小さい黒い丸',
      '左に赤い三角形',
      '右に青い三角形',
      '左下に茶色の縦長の四角',
      '右下に灰色の縦長の四角',
      '上に小さなピンクの丸',
      '左上に小さなオレンジの丸',
    ],
  },
  {
    id: 'park-01',
    title: '公園',
    difficulty: 'hard',
    utterances: [
      '下に緑の横長の四角を描いて',
      '左下に茶色の縦長の四角',
      'その上に小さな緑の丸',
      '右下に茶色の縦長の四角',
      'その上に小さな緑の丸',
      '上に黄色い丸',
      '真ん中に青い横長の四角',
      '左にとても小さい灰色の丸',
      '右にとても小さい灰色の丸',
    ],
  },
  {
    id: 'harbor-01',
    title: '港',
    difficulty: 'hard',
    utterances: [
      '下に大きい青い横長の四角を描いて',
      '左にベージュの横長の四角',
      '左に灰色の縦長の四角',
      'その上に小さな赤い三角形',
      '右に小さな灰色の横長の四角',
      'その上に黒い縦の線',
      '上に小さな黄色い丸',
      '右上に小さな白い丸',
      '右下に小さな水色の丸',
    ],
  },
  {
    id: 'animal-01',
    title: '動物の顔',
    difficulty: 'hard',
    utterances: [
      '真ん中に大きなオレンジの丸を描いて',
      '左上に小さな茶色の三角形',
      '右上に小さな茶色の三角形',
      'オレンジの丸の左にとても小さい黒い丸',
      'オレンジの丸の右にとても小さい黒い丸',
      'オレンジの丸の下にとても小さいピンクの丸',
      'ピンクの丸の下にとても小さい赤い横長の四角',
      '上にとても小さい茶色の三角形',
      '下にとても小さい黒い丸',
    ],
  },
  {
    id: 'camp-01',
    title: 'キャンプ',
    difficulty: 'hard',
    utterances: [
      '下に緑の横長の四角を描いて',
      '真ん中に大きなベージュの三角形',
      'ベージュの三角形の下に小さな茶色の横長の四角',
      '茶色の四角の上にとても小さい赤い三角形',
      'その左にとても小さいオレンジの丸',
      '上に小さな黄色い丸',
      '左下に黒い縦の線',
      'その上に小さな緑の丸',
      '右下に小さな灰色の四角',
    ],
  },

  // —— Expert ——
  {
    id: 'city-01',
    title: '街の風景',
    difficulty: 'expert',
    utterances: [
      '下に灰色の横長の四角を描いて',
      '左に青い縦長の四角',
      '青い四角の上にとても小さい黄色い四角',
      '右にベージュの縦長の四角',
      'ベージュの四角の上にとても小さい水色の四角',
      '真ん中に灰色の縦長の四角',
      '真ん中にとても小さい黒い四角',
      '上に小さな黄色い丸',
      '左上に小さな白い丸',
      '右上に小さな白い丸',
      '左下に緑の小さな四角',
      '右下に緑の小さな四角',
      '真ん中にとても小さい赤い横の線',
    ],
  },
  {
    id: 'spacebase-01',
    title: '宇宙基地',
    difficulty: 'expert',
    utterances: [
      '下に灰色の横長の四角を描いて',
      'その上に大きな灰色の丸',
      '左に青い縦長の四角',
      '右に青い縦長の四角',
      '上に小さな黄色い丸',
      '左上に小さな白い丸',
      '右上に小さなオレンジの丸',
      '真ん中にとても小さい赤い丸',
      '左下に黒い横の線',
      '右下に黒い横の線',
      '上にとても小さい水色の四角',
      '下にとても小さい茶色の四角',
      '真ん中にとても小さい緑の丸',
    ],
  },
  {
    id: 'factory-01',
    title: '工場',
    difficulty: 'expert',
    utterances: [
      '下に灰色の横長の四角を描いて',
      '左にベージュの縦長の四角',
      '右にベージュの縦長の四角',
      '真ん中に灰色の縦長の四角',
      '左に黒い縦の線',
      'その上に小さな白い丸',
      '右に黒い縦の線',
      'その上に小さな白い丸',
      '上に小さな灰色の丸',
      '真ん中にとても小さい黄色い四角',
      '左下に茶色の小さな四角',
      '右下に青い小さな四角',
      '上にとても小さいオレンジの三角形',
    ],
  },
];

function buildStage(spec: Spec): Stage {
  let artwork: Artwork = emptyArtwork();
  for (const text of spec.utterances) {
    const r = interpretUtterance(artwork, text);
    if (r.kind !== 'applied') {
      throw new Error(`${spec.id}: 「${text}」 → ${r.kind} ${'message' in r ? r.message : JSON.stringify(r)}`);
    }
    artwork = r.artwork;
  }
  const shapes: Shape[] = artwork.shapes.map((s, i) => ({ ...s, id: `s${i + 1}` }));
  const stage: Stage = {
    id: spec.id,
    title: spec.title,
    difficulty: spec.difficulty,
    shapes,
  };
  const errors = validateStage(stage);
  if (errors.length) throw new Error(`${spec.id}: validate ${errors.join(', ')}`);
  const score = scoreArtwork(shapes, shapes).score;
  if (score !== 100) throw new Error(`${spec.id}: self-score ${score}`);
  return stage;
}

if (SPECS.length !== 20) throw new Error(`expected 20 specs, got ${SPECS.length}`);

for (const spec of SPECS) {
  const stage = buildStage(spec);
  const stagePath = join(root, 'src/data/stages', `${spec.id}.json`);
  const cmdPath = join(root, 'tests/fixtures/stages', `${spec.id}.commands.json`);
  writeFileSync(stagePath, `${JSON.stringify(stage, null, 2)}\n`);
  writeFileSync(cmdPath, `${JSON.stringify(spec.utterances, null, 2)}\n`);
  console.log(`ok ${spec.id} shapes=${stage.shapes.length} (${spec.difficulty})`);
}
