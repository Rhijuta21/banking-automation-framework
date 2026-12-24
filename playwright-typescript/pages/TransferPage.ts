import { Page } from '@playwright/test';

/**
 * transfer.htm is a single-page AJAX widget (POST to
 * services_proxy/bank/transfer, no page navigation) -- confirmed live by
 * reading the rendered page source. There is no OTP step anywhere in this
 * flow; ParaBank has no 2FA concept at all. The OTP gate in Workflow 2 is
 * deliberately layered in by the test itself (see
 * security/simulatedOtpService.ts) BEFORE calling submitTransfer here, not
 * scraped from any ParaBank page -- this class only drives ParaBank's real
 * transfer UI.
 */
export class TransferPage {
  constructor(private readonly page: Page) {}

  async open() {
    await this.page.goto('transfer.htm');
    // See OpenAccountPage.open() -- 'attached', not the default 'visible',
    // since an <option> never reports as visible outside an opened <select>.
    await this.page.waitForSelector('#fromAccountId option', { state: 'attached' });
  }

  async submitTransfer(amount: string, fromAccountId: string, toAccountId: string) {
    await this.page.fill('#amount', amount);
    await this.page.selectOption('#fromAccountId', fromAccountId);
    await this.page.selectOption('#toAccountId', toAccountId);
    await this.page.click('#transferForm input[type="submit"]');
  }

  async isTransferComplete(): Promise<boolean> {
    await Promise.race([
      this.page.waitForSelector('#showResult', { state: 'visible' }),
      this.page.waitForSelector('#showError', { state: 'visible' }),
    ]);
    return this.page.isVisible('#showResult');
  }

  async getResultText(): Promise<string> {
    return (await this.page.locator('#showResult p').first().textContent())?.trim() ?? '';
  }
}
