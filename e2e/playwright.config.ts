import { defineConfig } from '@playwright/test';

// E2E。実AmiVoice・APIキー・外部ネットワークは使わない。
// - フロント(vite :5174)と、fake AmiVoiceに接続する中継サーバ(:8100)を起動する。
//   開発サーバ(5173/8000)とは別ポートなので、開発中のサーバと共存できる。
// - ブラウザはインストール済みのChrome。疑似マイク(--use-fake-device-for-media-stream)で音声経路も検証する。
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:5174',
    channel: 'chrome',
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
      reuseExistingServer: false,
    },
    {
      command: '.venv/bin/python -m tests.e2e_server',
      cwd: '../backend',
      url: 'http://localhost:8100/api/health',
      reuseExistingServer: false,
    },
  ],
});
