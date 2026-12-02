import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
const systemChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const executablePath = process.env.CHROME_PATH ?? (existsSync(systemChrome) ? systemChrome : undefined);
export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:4178',
    launchOptions: { executablePath },
    screenshot: 'only-on-failure',
  },
  webServer: { command: 'pnpm build && pnpm preview --port 4178', url: 'http://127.0.0.1:4178', reuseExistingServer: false },
});
