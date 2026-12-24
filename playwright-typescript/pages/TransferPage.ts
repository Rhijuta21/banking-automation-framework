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

  /**
   * ParaBank's #toAccountId <select> only ever lists the logged-in
   * customer's own accounts, so there is no UI control to pick a
   * non-existent destination -- this injects the option directly, mirroring
   * what a malicious/buggy client could still POST to the real AJAX
   * endpoint. Confirmed live: ParaBank responds with a generic
   * "internal error" page (no graceful validation message), but the
   * underlying transfer is transactional -- the source account's balance is
   * NOT debited despite the error. This is real, reproducible ParaBank
   * behavior, not a simulation.
   */
  async submitTransferToNonexistentAccount(amount: string, fromAccountId: string, bogusToAccountId: string) {
    await this.page.fill('#amount', amount);
    await this.page.selectOption('#fromAccountId', fromAccountId);
    await this.page.evaluate((toId) => {
      const select = document.getElementById('toAccountId') as HTMLSelectElement;
      const option = document.createElement('option');
      option.value = toId;
      option.text = toId;
      select.appendChild(option);
      select.value = toId;
    }, bogusToAccountId);
    await this.page.click('#transferForm input[type="submit"]');
  }

  async isErrorShown(): Promise<boolean> {
    // Must wait, not check once -- an instant isVisible() right after the
    // click raced the AJAX response (confirmed live: the page snapshot at
    // failure time showed the error already rendered, just a beat after the
    // check ran).
    await Promise.race([
      this.page.waitForSelector('#showResult', { state: 'visible' }),
      this.page.waitForSelector('#showError', { state: 'visible' }),
    ]);
    return this.page.isVisible('#showError');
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
