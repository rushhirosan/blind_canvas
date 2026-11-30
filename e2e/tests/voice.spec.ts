import { expect, test } from '@playwright/test';

// 疑似マイク → AudioWorklet(16kHz PCM) → 同一オリジンWebSocket → 中継 → fake AmiVoice → ゲーム。
// fake上流は、PCMを3チャンク受け取ると「中央に赤い丸を描いて」をfinalで返す。

test('音声モードでClassic 1ゲームがマイク入力から完結する', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('blind-canvas:howto-seen', '1'));
  await page.reload();
  await page.getByRole('button', { name: 'Play' }).click();

  // 既定は音声（ADR-010）。health 取得後に有効化され、同意なしでは進めない。
  const voice = page.getByRole('radio', { name: '音声（マイク）' });
  await expect(voice).toBeEnabled({ timeout: 10_000 });
  await expect(voice).toBeChecked();
  const next = page.getByRole('button', { name: '次へ' });
  await expect(next).toBeDisabled();
  await page.getByLabel('音声が外部サービスへ送信されることに同意します').check();
  await next.click();

  // 疑似マイクの初期化を含むため余裕を持たせる
  await expect(page.getByRole('status').filter({ hasText: '準備完了' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('開始を押すまで音声は送信されません')).toBeVisible();
  await page.getByRole('button', { name: '開始' }).click();
  await expect(page.getByRole('timer')).toContainText('残り');

  // Classic: 正解は表示、作品は非表示。テキスト入力欄は出ない。
  await expect(page.getByRole('img', { name: 'お題の絵' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'あなたの作品' })).toHaveCount(0);
  await expect(page.getByLabel('発話（テキスト入力）')).toHaveCount(0);

  // 確定結果だけがコマンドとして適用され、文字で通知される
  await expect(page.getByRole('status').filter({ hasText: '赤い丸を追加しました' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('list', { name: '発話ログ' })).toContainText('中央に赤い丸を描いて');
  await expect(page.getByRole('img', { name: 'あなたの作品' })).toHaveCount(0);

  // 終了 → 残りのfinal(「右に青い四角」)を受けてから採点
  await page.getByRole('button', { name: '完成して終了' }).click();
  await expect(page.getByRole('heading', { name: /結果/ })).toBeVisible();
  await expect(page.getByLabel(/スコア \d+ 点/)).toBeVisible();
  await expect(page.getByLabel('スコア 0 点')).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'あなたの作品' })).toBeVisible();
});

test('音声モードでマイクが拒否されるとエラー画面になり、設定へ戻れる', async ({ browser }) => {
  const context = await browser.newContext({ permissions: [] }); // マイク許可なし
  const page = await context.newPage();
  // 疑似UIの自動許可を使わずに拒否を再現するため、getUserMediaを拒否する
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
  });
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('blind-canvas:howto-seen', '1'));
  await page.reload();
  await page.getByRole('button', { name: 'Play' }).click();
  const voice = page.getByRole('radio', { name: '音声（マイク）' });
  await expect(voice).toBeEnabled({ timeout: 10_000 });
  await expect(voice).toBeChecked();
  await page.getByLabel('音声が外部サービスへ送信されることに同意します').check();
  await page.getByRole('button', { name: '次へ' }).click();
  await expect(page.getByRole('alert')).toContainText('マイクの使用が許可されませんでした');
  await page.getByRole('button', { name: '設定に戻る' }).click();
  await expect(page.getByRole('heading', { name: '設定' })).toBeVisible();
  await context.close();
});
