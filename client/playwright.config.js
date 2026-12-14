import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://localhost:5173',
    channel: 'chrome',
    headless: true,
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'npm --prefix ../server run dev',
      url: 'http://localhost:5000/api/v1/health',
      reuseExistingServer: true,
      timeout: 60_000,
      env: {
        DEV_IN_MEMORY_FALLBACK: 'true',
      },
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
