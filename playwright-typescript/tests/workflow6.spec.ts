import { test, expect } from '../fixtures/pages';
import { randomCustomer } from '../test-data/customerFactory';
import { SimulatedLockoutService } from '../security/simulatedLockoutService';

/**
 * Workflow 6 -- Account Security.
 *
 * Update Contact Info is a real ParaBank feature (its own implementation
 * quirk: the AJAX "success" path actually fires through jQuery's error
 * callback when status===200 -- confirmed live, documented in
 * UpdateProfilePage). Session handling is real Tomcat session state,
 * exercised here by clearing cookies rather than waiting out a real
 * 30-minute timeout. Account lockout has no ParaBank equivalent at all
 * (confirmed live: repeated bad logins always return the same error, no
 * escalating block) -- it's a test-side simulation, same pattern as
 * Workflow 2's OTP gate.
 */
test.describe('Workflow 6: Account Security', () => {
  test('a customer can update their contact info', async ({
    registrationPage,
    updateProfilePage,
  }) => {
    const customer = randomCustomer();
    await registrationPage.open();
    await registrationPage.register(customer);
    expect(await registrationPage.isRegistrationSuccessful()).toBe(true);

    await updateProfilePage.open();
    await updateProfilePage.updateCity('Newtown');

    expect(await updateProfilePage.isUpdateSuccessful()).toBe(true);
  });

  test('an invalid login is rejected without revealing whether the username exists', async ({
    loginPage,
  }) => {
    await loginPage.open();
    await loginPage.login('definitely_nonexistent_user', 'wrongpass');

    expect(await loginPage.isLoginError()).toBe(true);
    // Same message for a bad username as ParaBank gives for a bad password
    // on a real username -- confirmed live -- a real (if accidental)
    // security positive worth asserting as a regression guard.
    expect(await loginPage.getErrorText()).toBe('The username and password could not be verified.');
  });

  test('clearing the session cookie requires logging in again to reach a protected page', async ({
    page,
    context,
    registrationPage,
    accountOverviewPage,
  }) => {
    const customer = randomCustomer();
    await registrationPage.open();
    await registrationPage.register(customer);
    expect(await registrationPage.isRegistrationSuccessful()).toBe(true);

    await accountOverviewPage.open();
    expect((await accountOverviewPage.getAccountIds()).length).toBeGreaterThan(0);

    // Simulates session expiry without waiting out Tomcat's real timeout.
    await context.clearCookies();

    // Confirmed live: an unauthenticated request to overview.htm renders
    // the "Customer Login" sidebar again (proof re-auth is required) --
    // alongside the same generic unhandled-error page seen elsewhere in
    // this app for other unauthenticated/invalid requests, rather than a
    // clean redirect to the login page.
    await page.goto('overview.htm');
    await expect(page.getByText('Customer Login')).toBeVisible();
  });

  test('the simulated lockout gate locks out after 3 consecutive failed logins', async ({ loginPage }) => {
    const lockout = new SimulatedLockoutService();

    for (let i = 0; i < 3; i++) {
      await loginPage.open();
      await loginPage.login('definitely_nonexistent_user', 'wrongpass');
      expect(await loginPage.isLoginError()).toBe(true);
      lockout.recordFailedAttempt();
    }

    expect(lockout.isLocked()).toBe(true);
    // By design, no further real login attempt is made once the simulated
    // gate reports locked -- mirroring how a real app would block the
    // request before it ever reaches the login handler.
    expect(() => lockout.recordFailedAttempt()).toThrow();
  });
});
