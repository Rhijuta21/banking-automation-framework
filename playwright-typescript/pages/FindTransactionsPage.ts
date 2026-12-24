import { Page } from '@playwright/test';

export interface TransactionRow {
  date: string;
  description: string;
  debit: string;
  credit: string;
}

/**
 * findtrans.htm offers four independent search modes (by transaction ID,
 * by date, by date range, by amount), each its own button hitting a
 * different AJAX endpoint -- confirmed live by reading the rendered page
 * source. A 404 from the underlying REST call renders an EMPTY results
 * table (not the error state) -- confirmed live -- so "no matches" and
 * "the account genuinely has no transactions" both look the same as an
 * empty #transactionBody, which this page object surfaces as-is rather
 * than conflating with a real error.
 */
export class FindTransactionsPage {
  constructor(private readonly page: Page) {}

  async open() {
    await this.page.goto('findtrans.htm');
    await this.page.waitForSelector('#accountId option', { state: 'attached' });
  }

  async searchByDateRange(fromDateMMDDYYYY: string, toDateMMDDYYYY: string) {
    await this.page.fill('#fromDate', fromDateMMDDYYYY);
    await this.page.fill('#toDate', toDateMMDDYYYY);
    await this.page.click('#findByDateRange');
    await Promise.race([
      this.page.waitForSelector('#resultContainer', { state: 'visible' }),
      this.page.waitForSelector('#errorContainer', { state: 'visible' }),
    ]);
  }

  async isErrorShown(): Promise<boolean> {
    return this.page.isVisible('#errorContainer');
  }

  async getTransactionRows(): Promise<TransactionRow[]> {
    const rows = this.page.locator('#transactionBody tr');
    const count = await rows.count();
    const result: TransactionRow[] = [];

    for (let i = 0; i < count; i++) {
      const cells = rows.nth(i).locator('td');
      result.push({
        date: (await cells.nth(0).textContent())?.trim() ?? '',
        description: (await cells.nth(1).textContent())?.trim() ?? '',
        debit: (await cells.nth(2).textContent())?.trim() ?? '',
        credit: (await cells.nth(3).textContent())?.trim() ?? '',
      });
    }

    return result;
  }
}
