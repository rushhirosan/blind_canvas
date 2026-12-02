import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

// house-01 の推奨発話列（フロントの再現テストと同じfixture）
const utterances: string[] = JSON.parse(
  readFileSync(new URL('../../frontend/tests/fixtures/stages/house-01.commands.json', import.meta.url), 'utf-8'),
);

async function startGame(page: import('@playwright/test').Page) {
  await page.goto('/');
  // 初回チュートリアルをスキップ（TASK-015）。詳細設定経由で mock 用テキストと Easy を選ぶ。
  await page.evaluate(() => localStorage.setItem('blind-canvas:howto-seen', '1'));
  await page.reload();
  await page.getByRole('button', { name: '条件を選ぶ' }).click();
  // health 取得前でもテキストは選べる。既定音声に上書きされないことを兼ねて明示選択。
  await page.getByRole('radio', { name: 'テキスト入力（練習・開発用）' }).check();
  // 既定は Normal。house-01 の発話列で100点にするため Easy のお題を明示する。
  await page.getByRole('radio', { name: 'Easy' }).check();
  await page.getByLabel('お題').selectOption('house-01');
  await page.getByRole('button', { name: 'この条件で進む' }).click();
  // Ready完了で自動開始
  await expect(page.getByRole('timer')).toContainText('残り', { timeout: 15_000 });
}

test('Classicの1ゲームがmockで完結し、再現すると100点になる（AC-GM-001-01, AC-UI-002-01, AC-UI-001-01）', async ({ page }) => {
  await startGame(page);

  // Classic: 正解は表示、作品は非表示
  await expect(page.getByRole('img', { name: 'お題の絵' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'あなたの作品' })).toHaveCount(0);
  await expect(page.getByText('結果発表まで非表示')).toBeVisible();

  for (const text of utterances) {
    await page.getByLabel('発話（テキスト入力）').fill(text);
    await page.getByLabel('発話（テキスト入力）').press('Enter');
    await expect(page.getByRole('status').filter({ hasText: /追加しました|移動しました/ })).toBeVisible();
    // 操作中も作品SVGは出ない
    await expect(page.getByRole('img', { name: 'あなたの作品' })).toHaveCount(0);
  }

  await page.getByLabel('発話（テキスト入力）').fill('完成');
  await page.getByLabel('発話（テキスト入力）').press('Enter');

  await expect(page.getByRole('heading', { name: /結果/ })).toBeVisible();
  await expect(page.getByLabel('スコア 100 点')).toBeVisible();
  await expect(page.getByRole('img', { name: '正解の絵' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'あなたの作品' })).toBeVisible();
  await expect(page.getByText('図形の一致')).toBeVisible();

  // 再挑戦で条件選択に戻る
  await page.getByRole('button', { name: 'もう一度' }).click();
  await expect(page.getByRole('heading', { name: '条件を選ぶ' })).toBeVisible();
});

test('空の作品で「完成して終了」ボタンを押すと0点で結果が出る（空の作品は0点）', async ({ page }) => {
  await startGame(page);
  await page.getByRole('button', { name: '完成して終了' }).click();
  await expect(page.getByLabel('スコア 0 点')).toBeVisible();
});

test('理解できない発話は作品を変えず、文字で通知する。全消去は確認が必要（AC-CM-002, REQ-CM-004）', async ({ page }) => {
  await startGame(page);
  const input = page.getByLabel('発話（テキスト入力）');
  await input.fill('こんにちは');
  await input.press('Enter');
  await expect(page.getByRole('alert').filter({ hasText: '認識できませんでした' })).toBeVisible();

  await input.fill('中央に赤い丸を描いて');
  await input.press('Enter');
  await input.fill('全部消して');
  await input.press('Enter');
  await expect(page.getByRole('alertdialog', { name: '全消去の確認' })).toBeVisible();
  await page.getByRole('button', { name: 'いいえ' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  await page.getByRole('button', { name: '完成して終了' }).click();
  // 全消去をキャンセルしたので作品に図形が残り、0点ではない
  await expect(page.getByLabel('スコア 0 点')).toHaveCount(0);
});

test('描画時間を75秒にするとCustomと表示される（AC-GM-002-01）', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('blind-canvas:howto-seen', '1'));
  await page.reload();
  await page.getByRole('button', { name: '条件を選ぶ' }).click();
  const slider = page.getByRole('slider');
  await slider.fill('75');
  await expect(page.getByText('Custom')).toBeVisible();
  await expect(page.getByText('75秒')).toBeVisible();
});

test('初回は遊び方を確認してからClassic開始へ進める（AC-UI-003-01）', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.removeItem('blind-canvas:howto-seen'));
  await page.reload();
  await page.getByRole('button', { name: 'すぐ遊ぶ' }).click();
  await expect(page.getByRole('heading', { name: '遊び方' })).toBeVisible();
  await expect(page.getByText('1回の発話で1つの指示だけ')).toBeVisible();
  // 音声が既定（ADR-010）。同意なしでは進めない。
  const consent = page.getByLabel('音声が外部サービスへ送信されることに同意します');
  await expect(consent).toBeVisible({ timeout: 10_000 });
  const start = page.getByRole('button', { name: 'すぐ遊ぶ' });
  await expect(start).toBeDisabled();
  await consent.check();
  await expect(start).toBeEnabled();
  await start.click();
  await expect(page.getByRole('status').filter({ hasText: /準備/ })).toBeVisible({ timeout: 15_000 });
});

test('中断するとマイク・接続を解放して条件選択へ戻る', async ({ page }) => {
  await startGame(page);
  await page.getByRole('button', { name: '中断' }).click();
  await expect(page.getByRole('heading', { name: '条件を選ぶ' })).toBeVisible();
});

test('制限時間が来ると入力を止めて自動で採点・結果表示する（REQ-GM-003）', async ({ page }) => {
  await page.clock.install();
  await startGame(page);
  const input = page.getByLabel('発話（テキスト入力）');
  await input.fill('中央に赤い丸を描いて');
  await input.press('Enter');
  await page.clock.fastForward(125_000); // Easyの既定は120秒
  await expect(page.getByRole('heading', { name: /結果/ })).toBeVisible();
  await expect(page.getByLabel(/スコア \d+ 点/)).toBeVisible();
});

test('Full Blind: 観察後の描画では正解も作品も非表示（AC-GM-001-02）', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('blind-canvas:howto-seen', '1'));
  await page.reload();
  await page.getByRole('button', { name: '条件を選ぶ' }).click();
  await page.getByRole('radio', { name: /Full Blind/ }).check();
  await page.getByRole('radio', { name: 'テキスト入力（練習・開発用）' }).check();
  await page.getByRole('slider', { name: /観察時間/ }).fill('5');
  await page.getByRole('button', { name: 'この条件で進む' }).click();

  await expect(page.getByRole('heading', { name: '記憶フェーズ' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('img', { name: 'お題の絵' })).toBeVisible();
  await expect(page.getByText('この間は音声を送信しません')).toBeVisible();

  await expect(page.getByRole('heading', { name: '描画中' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('timer', { name: '残り時間' })).toContainText('残り');
  await expect(page.getByRole('img', { name: 'お題の絵' })).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'あなたの作品' })).toHaveCount(0);
  await expect(page.getByText('記憶を頼りに描画中')).toBeVisible();
  await expect(page.getByText('結果発表まで非表示')).toBeVisible();
});

test('Practice: 描画中に正解と作品の両方が見える', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('blind-canvas:howto-seen', '1'));
  await page.reload();
  await page.getByRole('button', { name: '条件を選ぶ' }).click();
  await page.getByRole('radio', { name: /Practice/ }).check();
  await page.getByRole('radio', { name: 'テキスト入力（練習・開発用）' }).check();
  await page.getByRole('button', { name: 'この条件で進む' }).click();
  await expect(page.getByRole('timer', { name: '残り時間' })).toContainText('残り', { timeout: 15_000 });
  await expect(page.getByRole('img', { name: 'お題の絵' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'あなたの作品' })).toBeVisible();
});
