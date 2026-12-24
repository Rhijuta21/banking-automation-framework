import { Page } from '@playwright/test';

/**
 * updateprofile.htm has NO password field at all -- confirmed live by
 * reading the full rendered form -- so there is no real "change password"
 * feature anywhere in ParaBank to drive. Only name/address/phone are
 * editable. Its "success" path is a genuine ParaBank implementation quirk:
 * the AJAX success callback is a documented no-op (their own code comment:
 * "Will always fail if the update succeeds because its trying to parse the
 * response as JSON"), and the real success signal instead arrives through
 * the error callback when status===200 -- confirmed live, this page object
 * only cares about the resulting #updateProfileResult visibility, not which
 * jQuery callback got there.
 */
export class UpdateProfilePage {
  constructor(private readonly page: Page) {}

  async open() {
    await this.page.goto('updateprofile.htm');
    await this.page.waitForSelector('input[name="customer.firstName"]');
    // Fields are populated by an AJAX GET after load; wait for a non-empty
    // value so a subsequent update doesn't race an empty form.
    await this.page.waitForFunction(() => {
      const el = document.querySelector('input[name="customer.firstName"]') as HTMLInputElement | null;
      return !!el && el.value.length > 0;
    });
  }

  async updateCity(newCity: string) {
    await this.page.fill('input[name="customer.address.city"]', newCity);
    await this.page.click('input[type="button"]');
    await Promise.race([
      this.page.waitForSelector('#updateProfileResult', { state: 'visible' }),
      this.page.waitForSelector('#updateProfileError', { state: 'visible' }),
    ]);
  }

  async isUpdateSuccessful(): Promise<boolean> {
    return this.page.isVisible('#updateProfileResult');
  }
}
