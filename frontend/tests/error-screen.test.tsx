import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ErrorScreen } from '../src/app/screens/ErrorScreen';
import { createClassicConfig } from '../src/features/game/config';
import { initialGameState } from '../src/features/game/reducer';
import type { GameState } from '../src/features/game/types';
import type { Stage } from '../src/domain/drawing/types';

const stage: Stage = { id: 'st', title: 'テスト', difficulty: 'easy', shapes: [] };

describe('S07 Error / REQ-GM-004 再試行', () => {
  it('設定とお題が残っていれば再試行できる', () => {
    const state: GameState = {
      ...initialGameState,
      phase: 'ERROR',
      config: createClassicConfig('normal', 60, 'st'),
      stage,
      error: { kind: 'connection', message: '通信が切断されました' },
    };
    const html = renderToStaticMarkup(
      <ErrorScreen state={state} onRetry={() => {}} onBack={() => {}} />,
    );
    expect(html).toContain('再試行');
    expect(html).toContain('条件選択に戻る');
    expect(html).toContain('通信が切断されました');
    expect(html).not.toMatch(/disabled/);
  });

  it('設定が無い場合は再試行を無効化する', () => {
    const state: GameState = {
      ...initialGameState,
      phase: 'ERROR',
      error: { kind: 'unknown', message: '予期しないエラー' },
    };
    const html = renderToStaticMarkup(
      <ErrorScreen state={state} onRetry={() => {}} onBack={() => {}} />,
    );
    expect(html).toContain('disabled');
  });
});
