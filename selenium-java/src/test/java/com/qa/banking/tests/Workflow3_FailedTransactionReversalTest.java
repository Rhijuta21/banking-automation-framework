package com.qa.banking.tests;

import com.qa.banking.base.BaseTest;
import com.qa.banking.db.DbHelper;
import com.qa.banking.pages.AccountOverviewPage;
import com.qa.banking.pages.OpenAccountPage;
import com.qa.banking.pages.RegistrationPage;
import com.qa.banking.pages.TransferPage;
import com.qa.banking.testdata.Customer;
import com.qa.banking.testdata.CustomerFactory;
import org.testng.Assert;
import org.testng.annotations.Test;

import java.util.List;

/**
 * Workflow 3 -- Failed-Transaction Reversal (no duplicate debit).
 *
 * ParaBank has no insufficient-funds check at all (confirmed live: a
 * $999,999 transfer from a $515.50 account succeeds), so that path can't
 * exercise a failure. A transfer to a non-existent destination account DOES
 * genuinely fail (confirmed live: a raw, unhandled-exception error page --
 * not a clean validation message), and critically, the source account is
 * NOT left debited despite the failure -- real, reproducible ParaBank
 * behavior confirmed via direct HSQLDB inspection, not assumed. This test
 * is the regression guard for that transactional integrity.
 */
public class Workflow3_FailedTransactionReversalTest extends BaseTest {

    @Test(description = "A transfer to a non-existent account fails without debiting the source account")
    public void failedTransferDoesNotDebitSourceAccount() {
        RegistrationPage registrationPage = new RegistrationPage(driver());
        Customer customer = CustomerFactory.randomCustomer();
        registrationPage.open();
        registrationPage.register(customer);
        Assert.assertTrue(registrationPage.isRegistrationSuccessful());

        AccountOverviewPage overviewPage = new AccountOverviewPage(driver());
        overviewPage.open();
        String accountId = overviewPage.getAccountIds().get(0);
        String balanceBefore = overviewPage.getBalanceText();
        double dbBalanceBefore = DbHelper.getAccountBalance(accountId);
        int dbTransactionCountBefore = DbHelper.getTransactionCount(accountId);

        TransferPage transferPage = new TransferPage(driver());
        transferPage.open();
        transferPage.submitTransferToNonexistentAccount("50", accountId, "999999999");

        Assert.assertTrue(transferPage.isErrorShown(), "Expected ParaBank's error page for an invalid destination account");

        overviewPage.open();
        String balanceAfter = overviewPage.getBalanceText();
        Assert.assertEquals(balanceAfter, balanceBefore, "Source account must not be debited by a failed transfer");

        // Ground truth behind the UI reading: rules out a Debit row having
        // been inserted and silently excluded from the overview's rendering.
        Assert.assertEquals(DbHelper.getAccountBalance(accountId), dbBalanceBefore);
        Assert.assertEquals(DbHelper.getTransactionCount(accountId), dbTransactionCountBefore);
    }

    @Test(description = "The account remains fully usable for a real transfer after a failed attempt")
    public void accountRemainsUsableAfterFailedTransfer() {
        RegistrationPage registrationPage = new RegistrationPage(driver());
        Customer customer = CustomerFactory.randomCustomer();
        registrationPage.open();
        registrationPage.register(customer);
        Assert.assertTrue(registrationPage.isRegistrationSuccessful());

        AccountOverviewPage overviewPage = new AccountOverviewPage(driver());
        overviewPage.open();
        List<String> initialAccounts = overviewPage.getAccountIds();

        OpenAccountPage openAccountPage = new OpenAccountPage(driver());
        openAccountPage.open();
        String secondAccountId = openAccountPage.openNewAccount(OpenAccountPage.SAVINGS, initialAccounts.get(0));

        TransferPage transferPage = new TransferPage(driver());
        transferPage.open();
        transferPage.submitTransferToNonexistentAccount("50", initialAccounts.get(0), "999999999");
        Assert.assertTrue(transferPage.isErrorShown());

        transferPage.open();
        transferPage.submitTransfer("25", initialAccounts.get(0), secondAccountId);
        Assert.assertTrue(transferPage.isTransferComplete(), "A real transfer should still succeed after an unrelated failed attempt");
    }
}
