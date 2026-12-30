import { defineConfig } from '@playwright/test';

// E2E: starts the Express API (port 4000) and the Next.js app (port 3000).
// Uses the Microsoft Edge that ships with Windows (channel 'msedge'), so no
// browser download is needed. Set PW_CHANNEL=chromium to use Playwright's own.
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3000',
    channel: process.env.PW_CHANNEL === 'chromium' ? undefined : 'msedge',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm start',
      cwd: '../backend',
      url: 'http://localhost:4000/api/v1/health',
      reuseExistingServer: true,
      env: { PORT: '4000', MONGO_URI: '', REDIS_URL: '' },
    },
    {
      command: 'npm run build && npm run start',
      url: 'http://localhost:3000/api/health',
      reuseExistingServer: true,
      timeout: 240_000,
    },
  ],
});
