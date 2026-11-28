import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

// house-01 の推奨発話列（フロントの再現テストと同じfixture）
const utterances: string[] = JSON.parse(
  readFileSync(new URL('../../frontend/tests/fixtures/stages/house-01.commands.json', import.meta.url), 'utf-8'),
);

async function startGame(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Play' }).click();
  // 既定は Normal。house-01 の発話列で100点にするため Easy のお題を明示する。
  await page.getByRole('radio', { name: 'Easy' }).check();
  await page.getByLabel('お題').selectOption('house-01');
  await page.getByRole('button', { name: '次へ' }).click();
  await expect(page.getByRole('status').filter({ hasText: '準備完了' })).toBeVisible();
  await page.getByRole('button', { name: '開始' }).click();
  await expect(page.getByRole('timer')).toContainText('残り');
}

test('Classicの1ゲームがmockで完結し、再現すると100点になる（AC-GM-001-01, AC-UI-002-01, AC-UI-001-01）', async ({ page }) => {
  await startGame(page);

  // Classic: 正解は表示、作品は非表示
  await expect(page.getByRole('img', { name: 'お題の絵' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'あなたの作品' })).toHaveCount(0);
  await expect(page.getByText('最後まで見えません')).toBeVisible();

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

  // 再挑戦で設定画面に戻る
  await page.getByRole('button', { name: 'もう一度' }).click();
  await expect(page.getByRole('heading', { name: '設定' })).toBeVisible();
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
  await page.getByRole('button', { name: 'Play' }).click();
  const slider = page.getByRole('slider');
  await slider.fill('75');
  await expect(page.getByText('Custom')).toBeVisible();
  await expect(page.getByText('75秒')).toBeVisible();
});

test('中断するとマイク・接続を解放して設定へ戻る', async ({ page }) => {
  await startGame(page);
  await page.getByRole('button', { name: '中断' }).click();
  await expect(page.getByRole('heading', { name: '設定' })).toBeVisible();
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
