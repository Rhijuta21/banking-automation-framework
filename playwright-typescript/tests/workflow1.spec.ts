import { test, expect } from '../fixtures/pages';
import { randomCustomer } from '../test-data/customerFactory';

/**
 * Workflow 1 -- Customer Onboarding (Registration).
 */
test.describe('Workflow 1: Onboarding', { tag: '@smoke' }, () => {
  test('a new customer can register and lands on a Customer Created confirmation', async ({
    registrationPage,
  }) => {
    const customer = randomCustomer();

    await registrationPage.open();
    await registrationPage.register(customer);

    expect(await registrationPage.isRegistrationSuccessful()).toBe(true);
  });

  test('registering with an already-used username is rejected with a clear error', async ({
    registrationPage,
  }) => {
    const first = randomCustomer();
    await registrationPage.open();
    await registrationPage.register(first);
    expect(await registrationPage.isRegistrationSuccessful()).toBe(true);

    const duplicate = { ...randomCustomer(), username: first.username };
    await registrationPage.open();
    await registrationPage.register(duplicate);

    expect(await registrationPage.getErrorText()).toBe('This username already exists.');
  });
});
