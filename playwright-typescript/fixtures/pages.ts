import { test as base } from '@playwright/test';
import { RegistrationPage } from '../pages/RegistrationPage';
import { AccountOverviewPage } from '../pages/AccountOverviewPage';
import { OpenAccountPage } from '../pages/OpenAccountPage';
import { TransferPage } from '../pages/TransferPage';
import { RequestLoanPage } from '../pages/RequestLoanPage';
import { FindTransactionsPage } from '../pages/FindTransactionsPage';
import { UpdateProfilePage } from '../pages/UpdateProfilePage';
import { LoginPage } from '../pages/LoginPage';

type Pages = {
  registrationPage: RegistrationPage;
  accountOverviewPage: AccountOverviewPage;
  openAccountPage: OpenAccountPage;
  transferPage: TransferPage;
  requestLoanPage: RequestLoanPage;
  findTransactionsPage: FindTransactionsPage;
  updateProfilePage: UpdateProfilePage;
  loginPage: LoginPage;
};

export const test = base.extend<Pages>({
  registrationPage: async ({ page }, use) => use(new RegistrationPage(page)),
  accountOverviewPage: async ({ page }, use) => use(new AccountOverviewPage(page)),
  openAccountPage: async ({ page }, use) => use(new OpenAccountPage(page)),
  transferPage: async ({ page }, use) => use(new TransferPage(page)),
  requestLoanPage: async ({ page }, use) => use(new RequestLoanPage(page)),
  findTransactionsPage: async ({ page }, use) => use(new FindTransactionsPage(page)),
  updateProfilePage: async ({ page }, use) => use(new UpdateProfilePage(page)),
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
});

export { expect } from '@playwright/test';
