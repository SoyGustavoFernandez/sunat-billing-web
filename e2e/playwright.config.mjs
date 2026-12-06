// Playwright settings: one worker, headless Chromium, reports and traces only under the ignored e2e/.artifacts
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

const artifacts = join(import.meta.dirname, '.artifacts');

export default defineConfig({
  testDir: join(import.meta.dirname, 'tests'),
  testMatch: '*.e2e.mjs',
  outputDir: join(artifacts, 'results'),
  reporter: [['list'], ['html', { outputFolder: join(artifacts, 'report'), open: 'never' }]],
  // The tests share one seeded stack and some of them change it, so they run in order
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL,
    headless: true,
    locale: 'es-PE',
    timezoneId: 'America/Lima',
    acceptDownloads: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
