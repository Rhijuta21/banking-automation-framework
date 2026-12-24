import { test, expect } from '../fixtures/pages';
import { randomCustomer } from '../test-data/customerFactory';
import { calculateEmi } from '../finance/loanCalculator';

/**
 * Workflow 4 -- Loan Application.
 *
 * ParaBank's real approve/deny decision (the "Available Funds" loan
 * processor) is exercised here with concrete cases confirmed live against a
 * fresh $515.50-balance account. EMI/amortization is this project's own
 * module (finance/loanCalculator.ts, unit-tested separately in
 * loanCalculator.spec.ts) -- ParaBank's loan response has no such concept,
 * so this workflow demonstrates it as an independent "what would the
 * repayment plan look like" calculation alongside the real approve/deny
 * result, never claiming ParaBank computed it.
 */
test.describe('Workflow 4: Loan Application', () => {
  async function registerAndGetAccountId(registrationPage: any, accountOverviewPage: any) {
    const customer = randomCustomer();
    await registrationPage.open();
    await registrationPage.register(customer);
    expect(await registrationPage.isRegistrationSuccessful()).toBe(true);

    await accountOverviewPage.open();
    return (await accountOverviewPage.getAccountIds())[0];
  }

  test('a loan well within available funds is approved and opens a new account', async ({
    registrationPage,
    accountOverviewPage,
    requestLoanPage,
  }) => {
    const accountId = await registerAndGetAccountId(registrationPage, accountOverviewPage);

    await requestLoanPage.open();
    await requestLoanPage.apply('1000', '50', accountId);

    expect(await requestLoanPage.isApproved()).toBe(true);
    expect(await requestLoanPage.getNewAccountId()).toMatch(/^\d+$/);
  });

  test('a loan far exceeding available funds is denied with a clear reason', async ({
    registrationPage,
    accountOverviewPage,
    requestLoanPage,
  }) => {
    const accountId = await registerAndGetAccountId(registrationPage, accountOverviewPage);

    await requestLoanPage.open();
    await requestLoanPage.apply('100000', '10', accountId);

    expect(await requestLoanPage.isApproved()).toBe(false);
    expect(await requestLoanPage.getDenialReason()).toBe(
      'We cannot grant a loan in that amount with your available funds.',
    );
  });

  test('independently of ParaBank\'s approve/deny decision, this project computes a real repayment schedule', () => {
    // Same $1000 loan as the approved case above -- a realistic illustrative
    // rate/tenure, entirely our own calculation.
    const emi = calculateEmi(1000, 12, 12);
    expect(emi).toBeGreaterThan(0);
    expect(emi * 12).toBeGreaterThan(1000); // total repayment exceeds principal once interest is included
  });
});
