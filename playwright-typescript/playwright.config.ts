import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['allure-playwright', { resultsDir: 'allure-results' }],
  ],
  use: {
    // Trailing slash matters: Playwright joins page.goto('register.htm')
    // against baseURL like `new URL(path, baseURL)`. A leading '/' on the
    // path (e.g. '/register.htm') is treated as absolute and DROPS the
    // '/parabank' segment entirely (confirmed live: produced a real Tomcat
    // 404 for http://localhost:8081/register.htm). Keeping the trailing
    // slash here and using relative paths with no leading slash everywhere
    // else avoids that.
    baseURL: process.env.BASE_URL ?? 'http://localhost:8081/parabank/',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
