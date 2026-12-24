import { Page } from '@playwright/test';

export class AccountOverviewPage {
  constructor(private readonly page: Page) {}

  async open() {
    await this.page.goto('overview.htm');
    // Account rows are injected by an AJAX call after load; wait for at
    // least one real row (an <a> inside the first data cell) before reading.
    await this.page.waitForSelector('#accountTable tbody tr td:first-child a');
  }

  async getAccountIds(): Promise<string[]> {
    return this.page.locator('#accountTable tbody tr td:first-child a').allTextContents();
  }

  /** Balance text as rendered (e.g. "$515.50") for the account at the given row index (0-based). */
  async getBalanceText(rowIndex = 0): Promise<string> {
    return (await this.page.locator('#accountTable tbody tr').nth(rowIndex).locator('td').nth(1).textContent())?.trim() ?? '';
  }
}
