/**
 * 本番 Fly URL で AmiVoice 音声デモを録画。
 * 各クリックはホバー → リップル → クリック → 間、でわかりやすくする。
 *
 * 実行: node e2e/record-demo-voice.mjs
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs/media');
const UTT_DIR = path.join(OUT_DIR, 'utterances');
const URL = 'https://voice-canvas-app.fly.dev/';
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const wavNames = ['u1.wav', 'u2.wav', 'u3.wav', 'u4.wav'];
const dataUrls = wavNames.map((name) => {
  const file = path.join(UTT_DIR, name);
  if (!fs.existsSync(file) || fs.statSync(file).size < 1000) {
    throw new Error(`missing/short wav: ${file}`);
  }
  const b64 = fs.readFileSync(file).toString('base64');
  return `data:audio/wav;base64,${b64}`;
});

const browser = await chromium.launch({
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({
  viewport: { width: 900, height: 720 },
  recordVideo: { dir: OUT_DIR, size: { width: 900, height: 720 } },
  locale: 'ja-JP',
  permissions: ['microphone'],
});
const page = await context.newPage();

await page.addInitScript(() => {
  const holders = {
    stream: null,
    setStream(s) {
      this.stream = s;
    },
  };
  window.__vcMic = holders;
  const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    if (constraints && constraints.audio) {
      for (let i = 0; i < 120; i++) {
        if (holders.stream) return holders.stream;
        await new Promise((r) => setTimeout(r, 50));
      }
      throw new Error('injected mic stream not ready');
    }
    return orig(constraints);
  };

  // デモ用クリックリップル
  window.__vcShowClick = (x, y) => {
    const el = document.createElement('div');
    el.setAttribute('data-demo-click', '1');
    Object.assign(el.style, {
      position: 'fixed',
      left: `${x - 22}px`,
      top: `${y - 22}px`,
      width: '44px',
      height: '44px',
      borderRadius: '50%',
      border: '3px solid #2563eb',
      background: 'rgba(37, 99, 235, 0.28)',
      boxShadow: '0 0 0 8px rgba(37, 99, 235, 0.15)',
      pointerEvents: 'none',
      zIndex: '2147483647',
      transition: 'opacity 0.45s ease, transform 0.45s ease',
      transform: 'scale(0.7)',
    });
    document.body.appendChild(el);
    requestAnimationFrame(() => {
      el.style.transform = 'scale(1.15)';
      el.style.opacity = '0';
    });
    setTimeout(() => el.remove(), 500);
  };
});

/** ホバー → リップル → クリック → 余韻 */
async function visibleClick(locator, { before = 700, after = 1100 } = {}) {
  await locator.scrollIntoViewIfNeeded();
  await locator.hover({ force: true }).catch(() => {});
  await pause(before);
  const box = await locator.boundingBox();
  if (box) {
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.evaluate(({ x, y }) => window.__vcShowClick(x, y), { x, y });
    await pause(180);
  }
  await locator.click({ force: true });
  await pause(after);
}

await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });
await page.evaluate(() => localStorage.setItem('blind-canvas:howto-seen', '1'));
await page.reload({ waitUntil: 'domcontentloaded' });

await page.evaluate(async () => {
  const ctx = new AudioContext();
  const dest = ctx.createMediaStreamDestination();
  window.__vcMic.setStream(dest.stream);
  window.__vcAudio = {
    ctx,
    async playDataUrl(dataUrl) {
      const res = await fetch(dataUrl);
      const buf = await res.arrayBuffer();
      const audio = await ctx.decodeAudioData(buf.slice(0));
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = 1.8;
      src.buffer = audio;
      src.connect(gain);
      gain.connect(dest);
      src.start();
      await new Promise((r) => {
        src.onended = r;
      });
    },
  };
  await ctx.resume();
});

await page.getByRole('button', { name: '条件を選ぶ' }).waitFor({ timeout: 30_000 });
await pause(3500);
await visibleClick(page.getByRole('button', { name: '条件を選ぶ' }), { before: 900, after: 1400 });

await pause(600);
await visibleClick(page.getByLabel('Easy'), { before: 800, after: 1000 });

await pause(500);
const stage = page.locator('#stage-choice');
await stage.scrollIntoViewIfNeeded();
await stage.hover();
await pause(700);
{
  const box = await stage.boundingBox();
  if (box) {
    await page.evaluate(({ x, y }) => window.__vcShowClick(x, y), {
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
    });
    await pause(180);
  }
}
await stage.selectOption('flag-01');
await pause(1200);

await visibleClick(page.getByLabel('音声が外部サービスへ送信されることに同意します'), {
  before: 800,
  after: 1100,
});
await visibleClick(page.getByRole('button', { name: 'この条件で進む' }), {
  before: 900,
  after: 1200,
});

await page.getByRole('timer').waitFor({ timeout: 45_000 });
await pause(900);

const playUtterance = async (index) => {
  await page.evaluate(async (u) => {
    await window.__vcAudio.playDataUrl(u);
  }, dataUrls[index]);
  await pause(2300);
};

await playUtterance(0);
await playUtterance(1);
await playUtterance(2);
await playUtterance(3);
await pause(500);
await visibleClick(page.getByRole('button', { name: '完成して終了' }), {
  before: 900,
  after: 800,
});

await page.getByRole('heading', { name: /結果/ }).waitFor({ timeout: 30_000 });
await pause(4000);

const videoPath = await page.video().path();
await context.close();
await browser.close();
console.log(videoPath);
