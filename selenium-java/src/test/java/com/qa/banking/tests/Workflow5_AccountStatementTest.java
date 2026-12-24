package com.qa.banking.tests;

import com.qa.banking.base.BaseTest;
import com.qa.banking.pages.AccountOverviewPage;
import com.qa.banking.pages.FindTransactionsPage;
import com.qa.banking.pages.RegistrationPage;
import com.qa.banking.pages.TransferPage;
import com.qa.banking.testdata.Customer;
import com.qa.banking.testdata.CustomerFactory;
import org.testng.Assert;
import org.testng.annotations.Test;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Optional;

/**
 * Workflow 5 -- Account Statement / Activity.
 *
 * A fresh account's opening balance is NOT itself a transaction row
 * (confirmed live: a brand-new account's date-range query returns []) --
 * only real transfers create queryable Debit/Credit rows. This test
 * generates two real transaction rows via a self-transfer and verifies
 * "Find by Date Range" surfaces both with the correct description/amount.
 */
public class Workflow5_AccountStatementTest extends BaseTest {

    private static String today() {
        return new SimpleDateFormat("MM-dd-yyyy").format(new Date());
    }

    @Test(description = "A date-range search surfaces real debit and credit rows from a transfer")
    public void dateRangeSearchSurfacesRealTransactionRows() {
        RegistrationPage registrationPage = new RegistrationPage(driver());
        Customer customer = CustomerFactory.randomCustomer();
        registrationPage.open();
        registrationPage.register(customer);
        Assert.assertTrue(registrationPage.isRegistrationSuccessful());

        AccountOverviewPage overviewPage = new AccountOverviewPage(driver());
        overviewPage.open();
        String accountId = overviewPage.getAccountIds().get(0);

        TransferPage transferPage = new TransferPage(driver());
        transferPage.open();
        transferPage.submitTransfer("20", accountId, accountId);
        Assert.assertTrue(transferPage.isTransferComplete());

        FindTransactionsPage findTransactionsPage = new FindTransactionsPage(driver());
        findTransactionsPage.open();
        String today = today();
        findTransactionsPage.searchByDateRange(today, today);

        Assert.assertFalse(findTransactionsPage.isErrorShown());
        List<FindTransactionsPage.TransactionRow> rows = findTransactionsPage.getTransactionRows();

        Optional<FindTransactionsPage.TransactionRow> sent = rows.stream()
                .filter(r -> r.description().contains("Funds Transfer Sent")).findFirst();
        Optional<FindTransactionsPage.TransactionRow> received = rows.stream()
                .filter(r -> r.description().contains("Funds Transfer Received")).findFirst();

        Assert.assertTrue(sent.isPresent());
        Assert.assertTrue(received.isPresent());
        Assert.assertEquals(sent.get().debit(), "$20.00");
        Assert.assertEquals(received.get().credit(), "$20.00");
    }

    @Test(description = "A date range with no activity returns an empty result, not an error")
    public void emptyDateRangeReturnsEmptyResultNotError() {
        RegistrationPage registrationPage = new RegistrationPage(driver());
        Customer customer = CustomerFactory.randomCustomer();
        registrationPage.open();
        registrationPage.register(customer);
        Assert.assertTrue(registrationPage.isRegistrationSuccessful());

        FindTransactionsPage findTransactionsPage = new FindTransactionsPage(driver());
        findTransactionsPage.open();
        String today = today();
        findTransactionsPage.searchByDateRange(today, today);

        Assert.assertFalse(findTransactionsPage.isErrorShown());
        Assert.assertTrue(findTransactionsPage.getTransactionRows().isEmpty());
    }
}
