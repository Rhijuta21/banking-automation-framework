import { test, expect } from '../fixtures/pages';
import { randomCustomer } from '../test-data/customerFactory';
import { getAccountBalance, getTransactionCount } from '../../database-validation/db';

/**
 * Workflow 3 -- Failed-Transaction Reversal (no duplicate debit).
 *
 * ParaBank has no insufficient-funds check at all (confirmed live: a
 * $999,999 transfer from a $515.50 account succeeds), so that path can't
 * exercise a failure. A transfer to a non-existent destination account DOES
 * genuinely fail (confirmed live: a raw, unhandled-exception error page --
 * not a clean validation message), and critically, the source account is
 * NOT left debited despite the failure -- real, reproducible ParaBank
 * behavior confirmed via direct HSQLDB inspection, not assumed. This test
 * is the regression guard for that transactional integrity.
 */
test.describe('Workflow 3: Failed-Transaction Reversal', () => {
  test('a transfer to a non-existent account fails without debiting the source account', async ({
    registrationPage,
    accountOverviewPage,
    transferPage,
  }) => {
    const customer = randomCustomer();
    await registrationPage.open();
    await registrationPage.register(customer);
    expect(await registrationPage.isRegistrationSuccessful()).toBe(true);

    await accountOverviewPage.open();
    const accountId = (await accountOverviewPage.getAccountIds())[0];
    const balanceBefore = await accountOverviewPage.getBalanceText();
    const dbBalanceBefore = await getAccountBalance(accountId);
    const dbTransactionCountBefore = await getTransactionCount(accountId);

    await transferPage.open();
    await transferPage.submitTransferToNonexistentAccount('50', accountId, '999999999');

    // ParaBank surfaces this as its generic unhandled-error page, not a
    // graceful validation message -- that poor UX is itself a known gap,
    // documented rather than hidden, but the integrity guarantee (no
    // partial debit) is what this test actually asserts.
    expect(await transferPage.isErrorShown()).toBe(true);

    await accountOverviewPage.open();
    const balanceAfter = await accountOverviewPage.getBalanceText();
    expect(balanceAfter).toBe(balanceBefore);

    // Ground truth behind the UI reading: the UI only ever shows what's in
    // the DB, so this additionally rules out any Debit row having been
    // inserted and silently excluded from the overview's balance rendering.
    expect(await getAccountBalance(accountId)).toBe(dbBalanceBefore);
    expect(await getTransactionCount(accountId)).toBe(dbTransactionCountBefore);
  });

  test('the account remains fully usable for a real transfer after a failed attempt', async ({
    registrationPage,
    accountOverviewPage,
    openAccountPage,
    transferPage,
  }) => {
    const customer = randomCustomer();
    await registrationPage.open();
    await registrationPage.register(customer);
    expect(await registrationPage.isRegistrationSuccessful()).toBe(true);

    await accountOverviewPage.open();
    const firstAccountId = (await accountOverviewPage.getAccountIds())[0];

    await openAccountPage.open();
    const secondAccountId = await openAccountPage.openNewAccount('1', firstAccountId);

    await transferPage.open();
    await transferPage.submitTransferToNonexistentAccount('50', firstAccountId, '999999999');
    expect(await transferPage.isErrorShown()).toBe(true);

    // No corrupted state should linger from the failed attempt above.
    await transferPage.open();
    await transferPage.submitTransfer('25', firstAccountId, secondAccountId);
    expect(await transferPage.isTransferComplete()).toBe(true);
  });
});
