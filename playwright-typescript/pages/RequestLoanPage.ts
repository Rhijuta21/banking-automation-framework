import { Page } from '@playwright/test';

/**
 * requestloan.htm is a single-page AJAX widget (POST to
 * services_proxy/bank/requestLoan) -- confirmed live. ParaBank's real
 * approve/deny decision is a genuine, non-trivial business rule (the
 * "Available Funds" loan processor, configured in admin.htm with a 20%
 * threshold) -- confirmed live with concrete cases against a $515.50
 * balance: amount=100/downPayment=100 -> Approved; amount=1000/downPayment=50
 * -> Approved; amount=100000/downPayment=10 -> Denied ("We cannot grant a
 * loan in that amount with your available funds."). This class drives that
 * real decision; it does NOT compute EMI/amortization -- ParaBank has no
 * such feature (confirmed: the response has no interest/schedule fields at
 * all, just approved/denied + a new account on approval). EMI/amortization
 * is a separate, clearly-labeled module this project adds on top (see
 * finance/loanCalculator.ts) -- see Phase 1 proposal, section 9.
 */
export class RequestLoanPage {
  constructor(private readonly page: Page) {}

  async open() {
    await this.page.goto('requestloan.htm');
    await this.page.waitForSelector('#fromAccountId option', { state: 'attached' });
  }

  async apply(amount: string, downPayment: string, fromAccountId: string) {
    await this.page.fill('#amount', amount);
    await this.page.fill('#downPayment', downPayment);
    await this.page.selectOption('#fromAccountId', fromAccountId);
    await this.page.click('input[type="button"]');
    await this.page.waitForSelector('#requestLoanResult, #requestLoanError', { state: 'visible', timeout: 10000 });
  }

  async isApproved(): Promise<boolean> {
    const status = await this.page.locator('#loanStatus').textContent();
    return status?.trim() === 'Approved';
  }

  async getDenialReason(): Promise<string> {
    return (await this.page.locator('#loanRequestDenied p.error').textContent())?.trim() ?? '';
  }

  async getNewAccountId(): Promise<string> {
    return (await this.page.locator('#newAccountId').textContent())?.trim() ?? '';
  }
}
