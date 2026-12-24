import { Page } from '@playwright/test';

/**
 * The login form (name="username"/name="password") is rendered in the
 * sidebar on any unauthenticated page, including index.htm -- confirmed
 * live. ParaBank gives the SAME error for a wrong password on a real
 * username as for a nonexistent username ("The username and password could
 * not be verified.") -- confirmed live -- a reasonable security practice
 * (no user-enumeration via error text), worth noting rather than assuming.
 * There is no lockout after repeated failures anywhere in ParaBank; see
 * security/simulatedLockoutService.ts for Workflow 6's test-side gate.
 */
export class LoginPage {
  constructor(private readonly page: Page) {}

  async open() {
    await this.page.goto('index.htm');
  }

  async login(username: string, password: string) {
    await this.page.fill('input[name="username"]', username);
    await this.page.fill('input[name="password"]', password);
    await this.page.click('form[name="login"] input[type="submit"]');
    await this.page.waitForLoadState('networkidle');
  }

  async isLoginError(): Promise<boolean> {
    // Must wait, not check once -- an instant isVisible() right after the
    // click raced the page's full-POST navigation in Firefox/WebKit
    // (confirmed live: the page snapshot at failure time showed the error
    // already rendered, just a beat after the check ran -- same class of
    // bug as the AJAX-response races elsewhere in this project).
    try {
      await this.page.locator('.error').first().waitFor({ state: 'visible', timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  async getErrorText(): Promise<string> {
    return (await this.page.locator('.error').first().textContent())?.trim() ?? '';
  }
}
