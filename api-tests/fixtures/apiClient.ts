import { test as base, APIRequestContext } from '@playwright/test';
import { randomCustomer, Customer } from '../../playwright-typescript/test-data/customerFactory';

type Fixtures = {
  /** A fresh, isolated API session (own cookie jar) per test. */
  api: APIRequestContext;
};

export const test = base.extend<Fixtures>({
  api: async ({ playwright, baseURL }, use) => {
    // ParaBank's REST layer defaults to XML, not JSON -- confirmed live, a
    // plain GET/POST with no Accept header returns an XML body even though
    // the WADL lists application/json as an available representation.
    // Requesting JSON by default here means every test's .json() call
    // actually works instead of failing to parse XML as JSON.
    const context = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { Accept: 'application/json' },
    });
    await use(context);
    await context.dispose();
  },
});

export { expect } from '@playwright/test';

export interface RegisteredCustomer {
  customer: Customer;
  customerId: string;
  accountId: string;
}

/**
 * There is no REST "create customer" endpoint (confirmed via the WADL --
 * only customers/update/{id} exists, not a POST to create one), so this
 * replicates the real register.htm GET-then-POST flow the browser form
 * itself does (register.htm's own Spring controller requires a prior GET
 * to bind the session-scoped customerForm -- confirmed live, a raw POST
 * without it throws "Expected session attribute 'customerForm'"), then
 * reads the customerId embedded in overview.htm's inline script and uses
 * the real, session-independent public REST API from there on.
 */
export async function registerFreshCustomer(api: APIRequestContext): Promise<RegisteredCustomer> {
  const customer = randomCustomer();

  await api.get('register.htm');
  const registerResp = await api.post('register.htm', {
    form: {
      'customer.firstName': customer.firstName,
      'customer.lastName': customer.lastName,
      'customer.address.street': customer.street,
      'customer.address.city': customer.city,
      'customer.address.state': customer.state,
      'customer.address.zipCode': customer.zipCode,
      'customer.phoneNumber': customer.phoneNumber,
      'customer.ssn': customer.ssn,
      'customer.username': customer.username,
      'customer.password': customer.password,
      repeatedPassword: customer.password,
    },
  });
  const registerBody = await registerResp.text();
  if (!registerBody.includes('Welcome')) {
    throw new Error(`Registration failed for ${customer.username}: ${registerBody.slice(0, 300)}`);
  }

  const overviewResp = await api.get('overview.htm');
  const overviewBody = await overviewResp.text();
  const customerIdMatch = overviewBody.match(/customers\/"\s*\+\s*(\d+)\s*\+\s*"\/accounts/);
  if (!customerIdMatch) {
    throw new Error('Could not find customerId in overview.htm response');
  }
  const customerId = customerIdMatch[1];

  const accountsResp = await api.get(`services/bank/customers/${customerId}/accounts`);
  const accounts = await accountsResp.json();
  const accountId = String(accounts[0].id);

  return { customer, customerId, accountId };
}
