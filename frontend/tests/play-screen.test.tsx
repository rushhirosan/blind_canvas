import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PlayScreen } from '../src/app/screens/PlayScreen';
import { emptyArtwork } from '../src/domain/artwork';
import type { Shape, Stage } from '../src/domain/drawing/types';
import { initialGameState } from '../src/features/game/reducer';
import type { GameState } from '../src/features/game/types';

const circle: Shape = { id: 'p1', type: 'circle', color: 'red', x: 0.5, y: 0.5, w: 0.3, h: 0.3, rotation: 0 };
const stage: Stage = {
  id: 'st',
  title: 'ひみつのタイトル',
  difficulty: 'easy',
  shapes: [{ ...circle, id: 's1', color: 'blue' }],
};
const state: GameState = {
  ...initialGameState,
  phase: 'PLAYING',
  sessionId: 1,
  stage,
  deadline: performance.now() + 60_000,
  artwork: { ...emptyArtwork(), shapes: [circle], nextId: 2 },
  notice: { kind: 'success', text: '赤い丸を追加しました' },
};

describe('Classic表示制御 / Blind', () => {
  const html = renderToStaticMarkup(
    <PlayScreen state={state} onSubmitText={() => true} onConfirmClear={() => {}} onFinish={() => {}} onAbort={() => {}} />,
  );

  it('AC-GM-001-01: 正解は表示され、作品は非表示になる', () => {
    expect(html).toContain('aria-label="お題の絵"');
    expect(html).toContain('#3979D8'); // お題の色
    expect(html).not.toContain('#E5484D'); // 作品の色（赤）は描画されない
    expect(html).toContain('最後まで見えません');
  });

  it('AC-UI-002-01: 作品SVG・座標は出さず、操作結果は文字で通知する。お題タイトルも出さない', () => {
    expect(html).not.toContain('あなたの作品"'); // 作品SVGのaria-labelなし
    expect(html).toContain('赤い丸を追加しました');
    expect(html).not.toContain('ひみつのタイトル');
    expect(html).not.toMatch(/0\.5/);
  });
});
