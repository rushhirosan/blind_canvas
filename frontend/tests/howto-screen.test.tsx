import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HowToScreen } from '../src/app/screens/HowToScreen';
import { HomeScreen } from '../src/app/screens/HomeScreen';
import { defaultInputMode, resolveQuickStart } from '../src/app/screens/SettingsScreen';

describe('REQ-UI-003 / AC-UI-003-01 チュートリアル', () => {
  it('ホームに遊び方・条件を選ぶ・すぐ遊ぶがある', () => {
    const html = renderToStaticMarkup(
      <HomeScreen
        speechProvider="mock"
        onQuickPlay={() => {}}
        onSettings={() => {}}
        onHowTo={() => {}}
        showFirstVisitHint
      />,
    );
    expect(html).toContain('遊び方');
    expect(html).toContain('条件を選ぶ');
    expect(html).toContain('すぐ遊ぶ');
    expect(html).toContain('初めての方は');
    expect(html).toContain('Classic・Normal・60秒');
    expect(html).toContain('声で指示して、作品は結果まで隠すイメージ');
  });

  it('2回目以降の音声既定時はホームで同意が必要', () => {
    const html = renderToStaticMarkup(
      <HomeScreen
        speechProvider="amivoice"
        onQuickPlay={() => {}}
        onSettings={() => {}}
        onHowTo={() => {}}
      />,
    );
    expect(html).toContain('音声が外部サービスへ送信されることに同意します');
    expect(html).toMatch(/disabled/);
  });

  it('初回はホーム同意なしで遊び方へ進める', () => {
    const html = renderToStaticMarkup(
      <HomeScreen
        speechProvider="amivoice"
        onQuickPlay={() => {}}
        onSettings={() => {}}
        onHowTo={() => {}}
        showFirstVisitHint
      />,
    );
    expect(html).not.toContain('音声が外部サービスへ送信されることに同意します');
    expect(html).not.toMatch(/disabled/);
  });

  it('遊び方にルール・発話例・1回1指示・すぐ遊ぶ導線がある', () => {
    const html = renderToStaticMarkup(
      <HowToScreen speechProvider="mock" onContinue={() => {}} onBack={() => {}} />,
    );
    expect(html).toContain('正解の絵を見ながら');
    expect(html).toContain('最後まで見えません');
    expect(html).toContain('1回の発話で1つの指示だけ');
    expect(html).toContain('真ん中に赤い丸を描いて');
    expect(html).toContain('少し小さくして');
    expect(html).toContain('完成');
    expect(html).toContain('すぐ遊ぶは Classic');
    expect(html).toContain('Normal・60秒');
    expect(html).toContain('Practice / Memory / Full Blind');
    expect(html).toContain('条件を選ぶ');
    expect(html).toContain('すぐ遊ぶ');
    expect(html).toContain('同意が必要');
  });

  it('遊び方の音声既定時も同意なしでは進めない', () => {
    const html = renderToStaticMarkup(
      <HowToScreen speechProvider="amivoice" onContinue={() => {}} onBack={() => {}} />,
    );
    expect(html).toContain('音声が外部サービスへ送信されることに同意します');
    expect(html).toMatch(/disabled/);
  });

  it('ADR-010: amivoice のとき既定入力は voice、それ以外は text', () => {
    expect(defaultInputMode('amivoice')).toBe('voice');
    expect(defaultInputMode('mock')).toBe('text');
    expect(defaultInputMode('unavailable')).toBe('text');
    expect(defaultInputMode('loading')).toBe('text');
  });

  it('すぐ遊ぶの既定は Classic / Normal / 60秒 / 既定入力', () => {
    const picked = resolveQuickStart('amivoice');
    expect(picked).not.toBeNull();
    expect(picked!.config.mode).toBe('classic');
    expect(picked!.config.drawSeconds).toBe(60);
    expect(picked!.config.custom).toBe(false);
    expect(picked!.stage.difficulty).toBe('normal');
    expect(picked!.inputMode).toBe('voice');
  });
});
