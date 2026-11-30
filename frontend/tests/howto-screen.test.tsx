import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HowToScreen } from '../src/app/screens/HowToScreen';
import { HomeScreen } from '../src/app/screens/HomeScreen';
import { defaultInputMode } from '../src/app/screens/SettingsScreen';

describe('REQ-UI-003 / AC-UI-003-01 チュートリアル', () => {
  it('ホームに遊び方と Play がある', () => {
    const html = renderToStaticMarkup(
      <HomeScreen onPlay={() => {}} onHowTo={() => {}} showFirstVisitHint />,
    );
    expect(html).toContain('遊び方');
    expect(html).toContain('Play');
    expect(html).toContain('初めての方は');
  });

  it('遊び方にルール・発話例・1回1指示・Classic導線がある', () => {
    const html = renderToStaticMarkup(<HowToScreen onContinue={() => {}} onBack={() => {}} />);
    expect(html).toContain('正解の絵を見ながら');
    expect(html).toContain('最後まで見えません');
    expect(html).toContain('1回の発話で1つの指示だけ');
    expect(html).toContain('真ん中に赤い丸を描いて');
    expect(html).toContain('少し小さくして');
    expect(html).toContain('完成');
    expect(html).toContain('Normal・60秒');
    expect(html).toContain('設定へ進む');
    expect(html).toContain('同意が必要');
  });

  it('ADR-010: amivoice のとき既定入力は voice、それ以外は text', () => {
    expect(defaultInputMode('amivoice')).toBe('voice');
    expect(defaultInputMode('mock')).toBe('text');
    expect(defaultInputMode('unavailable')).toBe('text');
    expect(defaultInputMode('loading')).toBe('text');
  });
});
