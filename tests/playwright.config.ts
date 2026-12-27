import path from 'node:path';
import { defineConfig } from '@playwright/test';

const externalBaseUrl = process.env.BASE_URL?.trim();
const baseURL = externalBaseUrl || 'http://127.0.0.1:3100';
const repoRoot = path.resolve(__dirname, '..');

export default defineConfig({
  testDir: './e2e',
  outputDir: '../.next/playwright-results',
  reporter: [['list']],
  timeout: 30_000,
  expect: {
    timeout: 8_000,
  },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    channel: process.env.PW_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined),
    headless: true,
    trace: 'retain-on-failure',
  },
  ...(externalBaseUrl
    ? {}
    : {
        webServer: {
          command: 'npx next start -p 3100 -H 127.0.0.1',
          cwd: repoRoot,
          url: 'http://127.0.0.1:3100',
          reuseExistingServer: true,
          timeout: 60_000,
        },
      }),
});
