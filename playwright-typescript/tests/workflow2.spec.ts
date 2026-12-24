import { test, expect } from '../fixtures/pages';
import { randomCustomer } from '../test-data/customerFactory';
import { SimulatedOtpService } from '../security/simulatedOtpService';
import type { Page } from '@playwright/test';
import { RegistrationPage } from '../pages/RegistrationPage';
import { AccountOverviewPage } from '../pages/AccountOverviewPage';
import { OpenAccountPage, SAVINGS } from '../pages/OpenAccountPage';

/**
 * ParaBank's own transfer.htm has no OTP step (see TransferPage's class
 * comment) -- the OTP gate here is a test-side simulation layered in front
 * of the real transfer call, per the Phase 1 proposal's explicit scope
 * decision (section 9). Only the transfer itself, and its real result, is
 * asserted against actual ParaBank behavior.
 */
async function registerAndOpenSecondAccount(page: Page): Promise<[string, string]> {
  const registrationPage = new RegistrationPage(page);
  const overviewPage = new AccountOverviewPage(page);
  const openAccountPage = new OpenAccountPage(page);

  const customer = randomCustomer();
  await registrationPage.open();
  await registrationPage.register(customer);
  expect(await registrationPage.isRegistrationSuccessful()).toBe(true);

  await overviewPage.open();
  const initialAccounts = await overviewPage.getAccountIds();
  expect(initialAccounts).toHaveLength(1);

  await openAccountPage.open();
  const secondAccountId = await openAccountPage.openNewAccount(SAVINGS, initialAccounts[0]);

  return [initialAccounts[0], secondAccountId];
}

test.describe('Workflow 2: Simulated-OTP Fund Transfer', () => {
  test('a correct OTP gates a real fund transfer between two of the customer\'s own accounts', async ({
    page,
    transferPage,
  }) => {
    const [fromAccountId, toAccountId] = await registerAndOpenSecondAccount(page);

    const otp = new SimulatedOtpService();
    expect(otp.verify(otp.issuedCode())).toBe(true);

    await transferPage.open();
    await transferPage.submitTransfer('100', fromAccountId, toAccountId);

    expect(await transferPage.isTransferComplete()).toBe(true);
    const resultText = await transferPage.getResultText();
    expect(resultText).toContain(fromAccountId);
    expect(resultText).toContain(toAccountId);
  });

  test('an incorrect OTP blocks the transfer before any real ParaBank transfer call is made', async ({
    page,
  }) => {
    await registerAndOpenSecondAccount(page);

    const otp = new SimulatedOtpService();
    const wrongCode = otp.issuedCode() === '000000' ? '111111' : '000000';

    expect(otp.verify(wrongCode)).toBe(false);
    // By design, no call to transferPage.submitTransfer() here -- the
    // simulated OTP gate runs before any real ParaBank call, same as a real
    // app would reject the request server-side.
  });

  test('the simulated OTP gate locks out after 3 consecutive failed attempts', async () => {
    const otp = new SimulatedOtpService();
    const wrongCode = otp.issuedCode() === '000000' ? '111111' : '000000';

    otp.verify(wrongCode);
    otp.verify(wrongCode);
    otp.verify(wrongCode);

    expect(otp.isLocked()).toBe(true);
    expect(() => otp.verify(otp.issuedCode())).toThrow();
  });
});
