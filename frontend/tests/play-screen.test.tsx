import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PlayScreen } from '../src/app/screens/PlayScreen';
import { emptyArtwork } from '../src/domain/artwork';
import type { Shape, Stage } from '../src/domain/drawing/types';
import { createGameConfig } from '../src/features/game/config';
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
  config: createGameConfig('classic', 'easy', 120, 'st'),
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
    expect(html).toContain('結果発表まで非表示');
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

describe('P1モード表示制御', () => {
  it('Practice: 正解も作品も表示', () => {
    const html = renderToStaticMarkup(
      <PlayScreen
        state={{ ...state, config: createGameConfig('practice', 'easy', 120, 'st') }}
        onSubmitText={() => true}
        onConfirmClear={() => {}}
        onFinish={() => {}}
        onAbort={() => {}}
      />,
    );
    expect(html).toContain('aria-label="お題の絵"');
    expect(html).toContain('aria-label="あなたの作品"');
    expect(html).toContain('#E5484D');
  });

  it('AC-GM-001-02: Full Blind の描画中は正解も作品も非表示', () => {
    const html = renderToStaticMarkup(
      <PlayScreen
        state={{ ...state, config: createGameConfig('full-blind', 'normal', 60, 'st', 15) }}
        onSubmitText={() => true}
        onConfirmClear={() => {}}
        onFinish={() => {}}
        onAbort={() => {}}
      />,
    );
    expect(html).not.toContain('aria-label="お題の絵"');
    expect(html).not.toContain('aria-label="あなたの作品"');
    expect(html).toContain('記憶を頼りに描画中');
    expect(html).toContain('結果発表まで非表示');
  });

  it('Memory: 正解は非表示、作品は表示', () => {
    const html = renderToStaticMarkup(
      <PlayScreen
        state={{ ...state, config: createGameConfig('memory', 'normal', 60, 'st', 15) }}
        onSubmitText={() => true}
        onConfirmClear={() => {}}
        onFinish={() => {}}
        onAbort={() => {}}
      />,
    );
    expect(html).not.toContain('aria-label="お題の絵"');
    expect(html).toContain('aria-label="あなたの作品"');
    expect(html).toContain('#E5484D');
  });
});

describe('Classic自動開始の準備表示（Ready画面を挟まない）', () => {
  it('PREPARINGでも描画レイアウトのまま準備ステータスと送信前説明を出す', () => {
    const html = renderToStaticMarkup(
      <PlayScreen
        state={{
          ...state,
          phase: 'PREPARING',
          inputMode: 'voice',
          deadline: null,
          notice: null,
          artwork: emptyArtwork(),
        }}
        onSubmitText={() => true}
        onConfirmClear={() => {}}
        onFinish={() => {}}
        onAbort={() => {}}
      />,
    );
    expect(html).toContain('描画中');
    expect(html).toContain('準備中');
    expect(html).toContain('マイクを準備しています');
    expect(html).toContain('開始前は音声を送信しません');
    expect(html).toContain('aria-label="お題の絵"');
    expect(html).toContain('結果発表まで非表示');
    expect(html).not.toContain('マイクに向かって話してください');
  });

  it('PLAYINGの音声モードではマイクアイコン付きの案内を出す', () => {
    const html = renderToStaticMarkup(
      <PlayScreen
        state={{
          ...state,
          phase: 'PLAYING',
          inputMode: 'voice',
        }}
        onSubmitText={() => true}
        onConfirmClear={() => {}}
        onFinish={() => {}}
        onAbort={() => {}}
      />,
    );
    expect(html).toContain('マイクに向かって話してください');
    expect(html).toContain('voice-note-icon');
  });
});
