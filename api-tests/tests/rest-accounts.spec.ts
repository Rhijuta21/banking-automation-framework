import { test, expect } from '../fixtures/apiClient';
import { registerFreshCustomer } from '../fixtures/apiClient';

/**
 * GET /services/bank/customers/{id}, /customers/{id}/accounts,
 * /accounts/{id}, /accounts/{id}/transactions/fromDate/{from}/toDate/{to}.
 * All confirmed live via the WADL and direct calls.
 */
test.describe('REST: Customers and Accounts', () => {
  test('a freshly registered customer is retrievable by ID', async ({ api }) => {
    const { customer, customerId } = await registerFreshCustomer(api);

    const resp = await api.get(`services/bank/customers/${customerId}`);
    expect(resp.status()).toBe(200);

    const body = await resp.json();
    expect(body).toMatchObject({
      id: Number(customerId),
      firstName: customer.firstName,
      lastName: customer.lastName,
    });
  });

  test('a fresh customer has exactly one CHECKING account with the $515.50 opening balance', async ({ api }) => {
    const { customerId } = await registerFreshCustomer(api);

    const resp = await api.get(`services/bank/customers/${customerId}/accounts`);
    expect(resp.status()).toBe(200);

    const accounts = await resp.json();
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({ type: 'CHECKING', balance: 515.5 });
  });

  test('a date range with no transactions returns an empty array, not an error', async ({ api }) => {
    const { accountId } = await registerFreshCustomer(api);

    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateStr = `${mm}-${dd}-${now.getFullYear()}`;

    const resp = await api.get(`services/bank/accounts/${accountId}/transactions/fromDate/${dateStr}/toDate/${dateStr}`);
    expect(resp.status()).toBe(200);
    expect(await resp.json()).toEqual([]);
  });
});
