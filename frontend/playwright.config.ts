import { defineConfig } from '@playwright/test';

if (!process.env.E2E_URL) throw new Error('Run just e2e to create the temporary database.');

export default defineConfig({
  testDir: './e2e',
  outputDir: process.env.PLAYWRIGHT_OUTPUT_DIR || 'test-results',
  testMatch:
    process.env.E2E_VITE_MODE === 'preview'
      ? ['**/*.e2e.ts', '**/*.pwa.ts']
      : '**/*.e2e.ts',
  forbidOnly: true,
  workers: 1,
  retries: 0,
  timeout: 75_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_URL,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 12_000,
  },
});
