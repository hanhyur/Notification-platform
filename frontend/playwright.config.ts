import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4179';

export default defineConfig({
  testDir: './tests/browser',
  use: {
    baseURL,
    locale: 'ko-KR',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE },
  },
  webServer: {
    command: 'npm run preview -- --port 4179 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
});
