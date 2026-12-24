import { defineConfig } from '@playwright/test';

/**
 * API-only suite (REST + SOAP) -- no browser projects. Every test drives
 * request.newContext() directly (see fixtures/apiClient.ts). ParaBank's
 * real public REST/SOAP surface (services/bank/*, services/ParaBank) is
 * stateless and credential-per-call -- confirmed live (a plain GET to
 * services/bank/login/{u}/{p} with zero prior cookies returns the customer
 * directly) -- unlike the AJAX proxy (services_proxy/bank/*) the UI itself
 * uses, which is session-bound. There is no REST "create customer"
 * endpoint (confirmed via the WADL), so fixtures/apiClient.ts registers
 * fresh test customers the same way the real register.htm form does
 * (GET then POST, replicating the session-bound customerForm flow) rather
 * than relying on shared seed data.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : undefined,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['allure-playwright', { resultsDir: 'allure-results' }],
  ],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:8081/parabank/',
  },
});
