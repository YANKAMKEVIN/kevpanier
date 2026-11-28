import { defineConfig, devices } from '@playwright/test';

// En local dans le conteneur, Chromium est pré-installé ; en CI, Playwright installe le sien.
const executablePath = process.env.PW_CHROMIUM;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'off',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], ...(executablePath ? { launchOptions: { executablePath } } : {}) } },
    { name: 'bureau', use: { viewport: { width: 1280, height: 800 } }, testMatch: /bureau|hors-ligne/ },
  ],
  webServer: { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: !process.env.CI },
});
