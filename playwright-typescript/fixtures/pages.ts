import { test as base } from '@playwright/test';
import { RegistrationPage } from '../pages/RegistrationPage';
import { AccountOverviewPage } from '../pages/AccountOverviewPage';
import { OpenAccountPage } from '../pages/OpenAccountPage';
import { TransferPage } from '../pages/TransferPage';
import { RequestLoanPage } from '../pages/RequestLoanPage';

type Pages = {
  registrationPage: RegistrationPage;
  accountOverviewPage: AccountOverviewPage;
  openAccountPage: OpenAccountPage;
  transferPage: TransferPage;
  requestLoanPage: RequestLoanPage;
};

export const test = base.extend<Pages>({
  registrationPage: async ({ page }, use) => use(new RegistrationPage(page)),
  accountOverviewPage: async ({ page }, use) => use(new AccountOverviewPage(page)),
  openAccountPage: async ({ page }, use) => use(new OpenAccountPage(page)),
  transferPage: async ({ page }, use) => use(new TransferPage(page)),
  requestLoanPage: async ({ page }, use) => use(new RequestLoanPage(page)),
});

export { expect } from '@playwright/test';
