import { test, expect } from '../fixtures/apiClient';

/**
 * GET /services/bank/login/{username}/{password}
 * (com.parasoft.parabank.web.controller.RestServiceProxyController, exposed
 * via the public services/bank/* surface). Confirmed live: this works with
 * zero prior session/cookies -- a genuinely stateless, credential-per-call
 * endpoint, unlike the AJAX-proxy surface the UI itself uses.
 */
test.describe('REST: Login', () => {
  test('valid credentials return the customer record', async ({ api }) => {
    // Seeded demo account, confirmed to exist in every fresh ParaBank image.
    const resp = await api.get('services/bank/login/john/demo');
    expect(resp.status()).toBe(200);

    const body = await resp.json();
    expect(body).toMatchObject({
      id: expect.any(Number),
      firstName: 'John',
      lastName: 'Smith',
    });
  });

  test('invalid credentials return 400 with a clear message', async ({ api }) => {
    const resp = await api.get('services/bank/login/john/wrong-password');
    expect(resp.status()).toBe(400);
    expect(await resp.text()).toBe('Invalid username and/or password');
  });
});
