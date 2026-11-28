/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 開発時は /api と /ws を FastAPI（既定 8000、BACKEND_ORIGIN で変更可）へ中継し、本番と同じ同一オリジン構成にする。
const backend = process.env.BACKEND_ORIGIN ?? 'http://localhost:8000';
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': backend,
      '/ws': { target: backend.replace(/^http/, 'ws'), ws: true },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
