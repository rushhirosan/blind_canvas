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

  it('発話ログに反映/拒否とヒントを出し、作品座標は出さない', () => {
    const withLog = {
      ...state,
      transcripts: [
        { text: '中央に赤い丸を描いて', status: 'applied' as const, detail: '赤い丸を追加しました' },
        {
          text: '赤い三角の右に黄色い丸',
          status: 'rejected' as const,
          detail: '図形は1つずつ指示してください',
          tip: 'その右に黄色い丸',
        },
      ],
    };
    const logHtml = renderToStaticMarkup(
      <PlayScreen
        state={withLog}
        onSubmitText={() => true}
        onConfirmClear={() => {}}
        onFinish={() => {}}
        onAbort={() => {}}
      />,
    );
    expect(logHtml).toContain('発話ログ');
    expect(logHtml).toContain('反映');
    expect(logHtml).toContain('拒否');
    expect(logHtml).toContain('ヒント');
    expect(logHtml).toContain('言い方のコツ');
    expect(logHtml).not.toMatch(/x":0\./);
  });
});
