import { defineConfig, devices } from '@playwright/test';

import { appPort, backendAddress } from './e2e/addresses';

const phone = devices['iPhone 15'];

/**
 * Walks through the app in a browser, against the practice backend with the real database functions.
 * It checks the steps and the layout. It does not replace a look at a real iPhone and Android phone.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 3,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...phone,
    defaultBrowserType: 'chromium',
    baseURL: `http://localhost:${String(appPort)}`,
    trace: 'retain-on-failure',
    // A button that is missing ends a test soon, and not after minutes.
    actionTimeout: 10_000,
    // Chrome shows a moving test picture instead of a real camera.
    permissions: ['camera'],
    launchOptions: {
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
    ...(process.env.CI ? {} : { channel: 'chrome' }),
  },
  projects: [
    { name: 'phone' },
    {
      name: 'small-dark',
      use: { viewport: { width: 320, height: 568 }, colorScheme: 'dark' },
    },
  ],
  webServer: {
    command: `npx expo export --platform web --output-dir dist-web && node e2e/serve.mjs dist-web ${String(appPort)}`,
    url: `http://localhost:${String(appPort)}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      EXPO_PUBLIC_SUPABASE_URL: backendAddress,
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'practice-key',
      EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY: '',
    },
  },
});
