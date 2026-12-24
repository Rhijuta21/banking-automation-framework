import { test, expect } from '../fixtures/apiClient';
import { registerFreshCustomer } from '../fixtures/apiClient';

/**
 * POST /services/bank/requestLoan?customerId=&amount=&downPayment=&fromAccountId=.
 * Same real "Available Funds" approve/deny decision exercised via the UI in
 * Workflow 4, confirmed here directly against the REST layer.
 */
test.describe('REST: Request Loan', () => {
  test('a loan well within available funds is approved', async ({ api }) => {
    const { customerId, accountId } = await registerFreshCustomer(api);

    const resp = await api.post(
      `services/bank/requestLoan?customerId=${customerId}&amount=1000&downPayment=50&fromAccountId=${accountId}`);
    expect(resp.status()).toBe(200);

    const body = await resp.json();
    expect(body.approved).toBe(true);
    expect(body.accountId).toEqual(expect.any(Number));
  });

  test('a loan far exceeding available funds is denied with a clear message', async ({ api }) => {
    const { customerId, accountId } = await registerFreshCustomer(api);

    const resp = await api.post(
      `services/bank/requestLoan?customerId=${customerId}&amount=100000&downPayment=10&fromAccountId=${accountId}`);
    expect(resp.status()).toBe(200);

    const body = await resp.json();
    expect(body.approved).toBe(false);
    expect(body.message).toBe('error.insufficient.funds');
  });
});
