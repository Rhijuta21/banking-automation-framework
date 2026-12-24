import { test, expect } from '../fixtures/apiClient';
import { registerFreshCustomer } from '../fixtures/apiClient';

/**
 * POST /services/bank/transfer?fromAccountId=&toAccountId=&amount=.
 * Same underlying service the UI's transfer.htm calls via the
 * session-bound AJAX proxy -- this hits the real, public, stateless REST
 * endpoint directly instead.
 */
test.describe('REST: Transfer', () => {
  test('a self-transfer succeeds and leaves the balance unchanged', async ({ api }) => {
    const { accountId } = await registerFreshCustomer(api);

    const resp = await api.post(
      `services/bank/transfer?fromAccountId=${accountId}&toAccountId=${accountId}&amount=25`);
    expect(resp.status()).toBe(200);

    const accountResp = await api.get(`services/bank/accounts/${accountId}`);
    const account = await accountResp.json();
    expect(account.balance).toBe(515.5); // debit and credit of the same amount on the same account net to zero
  });

  test('a transfer to a non-existent account fails cleanly without debiting the source account', async ({ api }) => {
    const { accountId } = await registerFreshCustomer(api);

    const resp = await api.post(
      `services/bank/transfer?fromAccountId=${accountId}&toAccountId=999999999&amount=50`);
    // Confirmed live: the real public REST endpoint validates BOTH account
    // IDs upfront and returns a clean 400 -- genuinely better behavior than
    // the UI's own internal AJAX proxy path (services_proxy/bank/transfer),
    // which throws an unhandled 500 for the same bad input (see Workflow 3).
    // Worth noting as a real, confirmed difference between the two surfaces.
    expect(resp.status()).toBe(400);
    expect(await resp.text()).toBe(`Could not find account number ${accountId} and/or 999999999`);

    const accountResp = await api.get(`services/bank/accounts/${accountId}`);
    const account = await accountResp.json();
    expect(account.balance).toBe(515.5);
  });
});
