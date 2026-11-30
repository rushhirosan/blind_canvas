import { defineConfig } from '@playwright/test';

// E2E。実AmiVoice・APIキー・外部ネットワークは使わない。
// - フロント(vite :5174)と、fake AmiVoiceに接続する中継サーバ(:8100)を起動する。
//   開発サーバ(5173/8000)とは別ポートなので、開発中のサーバと共存できる。
// - ローカルはインストール済み Chrome。CI は Playwright の Chromium（CI=1）。
const isCi = !!process.env.CI;
const backendPython = isCi ? 'python' : '.venv/bin/python';

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: isCi ? 1 : 0,
  use: {
    baseURL: 'http://localhost:5174',
    ...(isCi ? {} : { channel: 'chrome' as const }),
    trace: 'retain-on-failure',
    permissions: ['microphone'],
    launchOptions: {
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    },
  },
  webServer: [
    {
      command: 'npm run dev -- --port 5174 --strictPort --bypass-lock',
      cwd: '../frontend',
      url: 'http://localhost:5174',
      env: { BACKEND_ORIGIN: 'http://localhost:8100' },
      reuseExistingServer: !isCi,
    },
    {
      command: `${backendPython} -m tests.e2e_server`,
      cwd: '../backend',
      url: 'http://localhost:8100/api/health',
      reuseExistingServer: !isCi,
    },
  ],
});
