import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0, // no repetir mutaciones sobre mismo fixture
  timeout: 240_000,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: { browserName: 'chromium', headless: process.env.QA_HEADLESS === 'YES', trace: 'off', screenshot: 'off', video: 'off' },
});
