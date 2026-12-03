import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test',
  testMatch: '**/*.e2e.ts',
  workers: 1,
  timeout: 120_000,
  reporter: 'list',
  outputDir: process.env.LMS_TEST_OUTPUT ?? 'test-results',
  use: {
    baseURL: process.env.LMS_E2E_URL ?? 'http://127.0.0.1:8086',
    launchOptions: { executablePath: process.env.LMS_BROWSER_EXECUTABLE || undefined },
  },
});
