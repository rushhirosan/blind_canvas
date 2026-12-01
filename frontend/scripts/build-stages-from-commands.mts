/**
 * 発話列fixtureからステージJSONを生成する（create-stage手順）。
 * 使い方: cd frontend && npx vitest run scripts/build-stages-from-commands.mts
 * （このファイルは vitest で実行するワンショット。通常の npm test には含めない）
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { emptyArtwork, type Artwork } from '../src/domain/artwork';
import type { Difficulty, Shape, Stage } from '../src/domain/drawing/types';
import { validateStage } from '../src/domain/drawing/validate';
import { interpretUtterance } from '../src/features/game/interpreter';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

type Spec = { id: string; title: string; difficulty: Difficulty; utterances: string[] };

const SPECS: Spec[] = [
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
    id: 'ship-01',
    title: '船',
    difficulty: 'normal',
    utterances: [
      '下に大きい青い横長の四角を描いて',
      'その上にベージュの横長の四角',
      '上に黒い縦の線',
      '右上に小さな赤い三角形',
      '左下に小さな水色の丸',
      '右下に小さな水色の丸',
    ],
  },
  {
    id: 'train-01',
    title: '電車',
    difficulty: 'normal',
    utterances: [
      '左に灰色の横長の四角を描いて',
      '右に灰色の横長の四角',
      '左にとても小さい黒い丸',
      '最後の図形を少し下に移動',
      '右にとても小さい黒い丸',
      '最後の図形を少し下に移動',
      '左にとても小さい水色の四角',
      '右にとても小さい黄色い四角',
    ],
  },
  {
    id: 'gift-01',
    title: 'プレゼント箱',
    difficulty: 'normal',
    utterances: [
      '真ん中に赤い四角を描いて',
      '上に黄色い横の線',
      '真ん中に黄色い縦の線',
      '上に小さなピンクの三角形',
      '左上に小さなオレンジの丸',
      '右上に小さなオレンジの丸',
    ],
  },
  {
    id: 'windmill-01',
    title: '風車',
    difficulty: 'normal',
    utterances: [
      '下に茶色の縦長の四角を描いて',
      '上に大きな灰色の丸',
      '上に赤い横の線',
      '上に青い縦の線',
      '左上に小さな黄色い三角形',
      '右下に小さな緑の四角',
    ],
  },
  {
    id: 'amusement-01',
    title: '遊園地',
    difficulty: 'hard',
    utterances: [
      '下に緑の横長の四角を描いて',
      '左に赤い三角形',
      '右に青い三角形',
      '真ん中に黄色い丸',
      '上に小さなピンクの丸',
      '左下に茶色の縦長の四角',
      '右下に灰色の縦長の四角',
      '真ん中にとても小さい黒い丸',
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
      '左に小さな緑の丸',
      '右下に茶色の縦長の四角',
      '右に小さな緑の丸',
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
      '下に青い横長の四角を描いて',
      '左にベージュの横長の四角',
      '左上に黒い縦の線',
      '右に灰色の横長の四角',
      '上に小さな黄色い丸',
      '右上に白い小さな丸',
      '左下に小さな茶色の四角',
      '真ん中に小さなオレンジの三角形',
      '右下に小さな水色の丸',
    ],
  },
  {
    id: 'animal-01',
    title: '動物の顔',
    difficulty: 'hard',
    utterances: [
      '真ん中に大きなオレンジの丸を描いて',
      '左に小さな黒い丸',
      '右に小さな黒い丸',
      '下に小さなピンクの丸',
      '上に小さな茶色の三角形',
      '左上に小さな茶色の三角形',
      '右上に小さな茶色の三角形',
      '真ん中にとても小さい黒い丸',
      '下にとても小さい赤い横長の四角',
    ],
  },
  {
    id: 'camp-01',
    title: 'キャンプ',
    difficulty: 'hard',
    utterances: [
      '下に緑の横長の四角を描いて',
      '真ん中にベージュの三角形',
      '下に茶色の横長の四角',
      '左に小さなオレンジの丸',
      '右に小さな青い丸',
      '上に小さな黄色い丸',
      '左下に黒い縦の線',
      '右下に灰色の小さな四角',
      '真ん中にとても小さい赤い三角形',
    ],
  },
  {
    id: 'city-01',
    title: '街の風景',
    difficulty: 'expert',
    utterances: [
      '下に灰色の横長の四角を描いて',
      '左に青い縦長の四角',
      '右にベージュの縦長の四角',
      '真ん中に灰色の縦長の四角',
      '左にとても小さい黄色い四角',
      '右にとても小さい水色の四角',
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
      '真ん中に大きな灰色の丸',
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
      '右に黒い縦の線',
      '上に小さな灰色の丸',
      '左上に小さな白い丸',
      '右上に小さな白い丸',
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
      throw new Error(`${spec.id}: 「${text}」 → ${r.kind} ${'message' in r ? r.message : ''}`);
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
  return stage;
}

for (const spec of SPECS) {
  const stage = buildStage(spec);
  const stagePath = join(root, 'src/data/stages', `${spec.id}.json`);
  const cmdPath = join(root, 'tests/fixtures/stages', `${spec.id}.commands.json`);
  writeFileSync(stagePath, `${JSON.stringify(stage, null, 2)}\n`);
  writeFileSync(cmdPath, `${JSON.stringify(spec.utterances, null, 2)}\n`);
  console.log(`ok ${spec.id} shapes=${stage.shapes.length}`);
}
