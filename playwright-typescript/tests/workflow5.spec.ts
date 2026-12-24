import { test, expect } from '../fixtures/pages';
import { randomCustomer } from '../test-data/customerFactory';

function todayMMDDYYYY(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${mm}-${dd}-${d.getFullYear()}`;
}

/**
 * Workflow 5 -- Account Statement / Activity.
 *
 * A fresh account's opening balance is NOT itself a transaction row
 * (confirmed live: a brand-new account's date-range query returns []) --
 * only real transfers create queryable Debit/Credit rows. This test
 * generates two real transaction rows via a self-transfer and verifies
 * "Find by Date Range" surfaces both with the correct description/amount.
 */
test.describe('Workflow 5: Account Statement / Activity', () => {
  test('a date-range search surfaces real debit and credit rows from a transfer', async ({
    registrationPage,
    accountOverviewPage,
    transferPage,
    findTransactionsPage,
  }) => {
    const customer = randomCustomer();
    await registrationPage.open();
    await registrationPage.register(customer);
    expect(await registrationPage.isRegistrationSuccessful()).toBe(true);

    await accountOverviewPage.open();
    const accountId = (await accountOverviewPage.getAccountIds())[0];

    await transferPage.open();
    await transferPage.submitTransfer('20', accountId, accountId);
    expect(await transferPage.isTransferComplete()).toBe(true);

    await findTransactionsPage.open();
    const today = todayMMDDYYYY();
    await findTransactionsPage.searchByDateRange(today, today);

    expect(await findTransactionsPage.isErrorShown()).toBe(false);
    const rows = await findTransactionsPage.getTransactionRows();

    const sent = rows.find((r) => r.description.includes('Funds Transfer Sent'));
    const received = rows.find((r) => r.description.includes('Funds Transfer Received'));

    expect(sent).toBeDefined();
    expect(received).toBeDefined();
    expect(sent!.debit).toBe('$20.00');
    expect(received!.credit).toBe('$20.00');
  });

  test('a date range with no activity returns an empty result, not an error', async ({
    registrationPage,
    findTransactionsPage,
  }) => {
    const customer = randomCustomer();
    await registrationPage.open();
    await registrationPage.register(customer);
    expect(await registrationPage.isRegistrationSuccessful()).toBe(true);

    await findTransactionsPage.open();
    // A fresh account has zero transaction rows (the opening balance isn't
    // one), so today's range should come back empty, not erroring.
    const today = todayMMDDYYYY();
    await findTransactionsPage.searchByDateRange(today, today);

    expect(await findTransactionsPage.isErrorShown()).toBe(false);
    expect(await findTransactionsPage.getTransactionRows()).toHaveLength(0);
  });
});
