import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ResultScreen } from '../src/app/screens/ResultScreen';
import { emptyArtwork } from '../src/domain/artwork';
import type { Shape, Stage } from '../src/domain/drawing/types';
import { scoreArtwork } from '../src/domain/scoring/score';
import { initialGameState } from '../src/features/game/reducer';
import type { GameState } from '../src/features/game/types';

const shape = (id: string, over: Partial<Shape> = {}): Shape => ({
  id, type: 'circle', color: 'red', x: 0.5, y: 0.5, w: 0.3, h: 0.3, rotation: 0, ...over,
});
const stage: Stage = {
  id: 'st', title: '赤い屋根の家', difficulty: 'easy',
  shapes: [shape('s1'), shape('s2', { color: 'blue', x: 0.2, y: 0.2 }), shape('s3', { color: 'green', x: 0.8, y: 0.8 })],
};
const player = [shape('p1'), shape('p2', { color: 'green', x: 0.2, y: 0.2 })];
const state = (incomplete: boolean): GameState => ({
  ...initialGameState,
  phase: 'RESULT',
  stage,
  artwork: { ...emptyArtwork(), shapes: player },
  result: {
    score: scoreArtwork(stage.shapes, player),
    incomplete,
    reason: incomplete ? 'timeout' : 'button',
    elapsedMs: 42_000,
  },
});

describe('S06 Result', () => {
  it('AC-UI-001-01: 正解と作品・点数・内訳・再挑戦が表示される', () => {
    const html = renderToStaticMarkup(<ResultScreen state={state(false)} onRetry={() => {}} onHome={() => {}} />);
    expect(html).toContain('aria-label="正解の絵"');
    expect(html).toContain('aria-label="あなたの作品"');
    expect(html).toContain('赤い屋根の家');
    expect(html).toMatch(/スコア \d+ 点/);
    for (const label of ['図形の一致', '位置', 'サイズ', '色', '向き']) expect(html).toContain(label);
    expect(html).toContain('正解3個中2個に対応しました');
    expect(html).toContain('もう一度');
    expect(html).toContain('ホームに戻る');
    expect(html).toContain('aria-label="タイム 42秒"');
    expect(html).toContain('結果画像を保存');
    expect(html).not.toContain('通信不完全');
    // スコア帯のフィードバック文言（アイコン付き）
    expect(html).toMatch(/すばらしい！|おしい！|もう一息|残念！/);
  });

  it('条件選択起点の結果は「条件選択に戻る」と表示する', () => {
    const html = renderToStaticMarkup(
      <ResultScreen
        state={{ ...state(false), returnTo: 'config' }}
        onRetry={() => {}}
        onHome={() => {}}
      />,
    );
    expect(html).toContain('条件選択に戻る');
    expect(html).not.toContain('ホームに戻る');
  });

  it('終了待ちタイムアウトの結果は通信不完全と明記し、共有ボタンを無効化する', () => {
    const html = renderToStaticMarkup(<ResultScreen state={state(true)} onRetry={() => {}} onHome={() => {}} />);
    expect(html).toContain('通信不完全');
    expect(html).toContain('disabled');
    expect(html).toContain('通常の結果画像として共有できません');
  });
});
