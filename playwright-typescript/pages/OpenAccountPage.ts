import { Page } from '@playwright/test';

export const CHECKING = '0';
export const SAVINGS = '1';

/**
 * A fresh registration only comes with one CHECKING account, so any test
 * that needs two distinct accounts (e.g. a transfer between accounts) must
 * open a second one first -- confirmed live (new customer had exactly
 * account #13566; opening SAVINGS from it produced #13677).
 */
export class OpenAccountPage {
  constructor(private readonly page: Page) {}

  async open() {
    await this.page.goto('openaccount.htm');
    // state: 'attached', not the default 'visible' -- an <option> has no
    // rendered box outside an opened <select> dropdown in any engine, so a
    // visibility wait on it never resolves (confirmed live: hung the full
    // 45s timeout across chromium/firefox/webkit even though the <select>
    // itself was genuinely visible with its option already populated).
    await this.page.waitForSelector('#fromAccountId option', { state: 'attached' });
  }

  async openNewAccount(accountType: string, fromAccountId: string): Promise<string> {
    await this.page.selectOption('#type', accountType);
    await this.page.selectOption('#fromAccountId', fromAccountId);
    await this.page.click('input[type="button"]');
    await this.page.waitForSelector('#newAccountId', { state: 'visible' });
    return (await this.page.textContent('#newAccountId'))?.trim() ?? '';
  }
}
