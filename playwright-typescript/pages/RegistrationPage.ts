import { Page } from '@playwright/test';
import { Customer } from '../test-data/customerFactory';

/**
 * register.htm has TWO forms -- the left-nav login form and #customerForm --
 * and BOTH have an input[type=submit]. Clicking an unscoped
 * input[type="submit"] hits the login form instead (confirmed live: lands
 * on an unrelated "Please enter a username and password" error), so every
 * locator here is scoped under #customerForm.
 *
 * On success ParaBank forwards back to the same register.htm URL with a
 * "Customer Created" <title> and a "Welcome <name>" banner -- there is no
 * URL change to assert on.
 */
export class RegistrationPage {
  constructor(private readonly page: Page) {}

  async open() {
    await this.page.goto('register.htm');
  }

  async register(customer: Customer) {
    await this.page.fill('input[name="customer.firstName"]', customer.firstName);
    await this.page.fill('input[name="customer.lastName"]', customer.lastName);
    await this.page.fill('input[name="customer.address.street"]', customer.street);
    await this.page.fill('input[name="customer.address.city"]', customer.city);
    await this.page.fill('input[name="customer.address.state"]', customer.state);
    await this.page.fill('input[name="customer.address.zipCode"]', customer.zipCode);
    await this.page.fill('input[name="customer.phoneNumber"]', customer.phoneNumber);
    await this.page.fill('input[name="customer.ssn"]', customer.ssn);
    await this.page.fill('input[name="customer.username"]', customer.username);
    await this.page.fill('input[name="customer.password"]', customer.password);
    await this.page.fill('input[name="repeatedPassword"]', customer.password);
    await this.page.click('#customerForm input[type="submit"]');
    await this.page.waitForLoadState('networkidle');
  }

  async isRegistrationSuccessful(): Promise<boolean> {
    // The <title> update lagged behind the rendered body in WebKit
    // (confirmed live: the success heading/paragraph were already in the
    // DOM while page.title() still read the old pre-submit title), so the
    // authoritative signal is the rendered confirmation heading/paragraph
    // itself, not document.title. A plain point-in-time isVisible() still
    // raced WebKit intermittently (confirmed live: ~1 in 5 runs), so this
    // waits (bounded) instead of checking once.
    try {
      await this.page.locator('h1.title', { hasText: 'Welcome' }).waitFor({ state: 'visible', timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  async getErrorText(): Promise<string> {
    return (await this.page.locator('.error').first().textContent())?.trim() ?? '';
  }
}
