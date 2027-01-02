import { defineConfig, devices } from '@playwright/test';

import { backendPort, helperPort, sitePort as port } from './e2e/ports.mjs';

/** Opens the finished website in a real browser, on a computer size and a phone size. */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    // At home, use the Chrome that is already installed. GitHub installs its own browser.
    ...(process.env.CI ? {} : { channel: 'chrome' }),
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'dark', use: { ...devices['Desktop Chrome'], colorScheme: 'dark' } },
  ],
  webServer: [
    {
      command: 'node e2e/practice-backend.mjs',
      url: `http://127.0.0.1:${String(helperPort)}`,
      reuseExistingServer: false,
    },
    {
      command: `npm run build && npm run start -- --port ${String(port)}`,
      url: `http://localhost:${String(port)}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${String(backendPort)}`,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'practice-key',
      },
    },
  ],
});
