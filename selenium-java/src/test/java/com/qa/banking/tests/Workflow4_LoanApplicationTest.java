package com.qa.banking.tests;

import com.qa.banking.base.BaseTest;
import com.qa.banking.finance.LoanCalculator;
import com.qa.banking.pages.AccountOverviewPage;
import com.qa.banking.pages.RegistrationPage;
import com.qa.banking.pages.RequestLoanPage;
import com.qa.banking.testdata.Customer;
import com.qa.banking.testdata.CustomerFactory;
import org.testng.Assert;
import org.testng.annotations.Test;

/**
 * Workflow 4 -- Loan Application.
 *
 * ParaBank's real approve/deny decision (the "Available Funds" loan
 * processor) is exercised here with concrete cases confirmed live against a
 * fresh $515.50-balance account. EMI/amortization is this project's own
 * module (com.qa.banking.finance.LoanCalculator, unit-tested separately in
 * LoanCalculatorTest) -- ParaBank's loan response has no such concept, so
 * this workflow demonstrates it as an independent "what would the
 * repayment plan look like" calculation alongside the real approve/deny
 * result, never claiming ParaBank computed it.
 */
public class Workflow4_LoanApplicationTest extends BaseTest {

    private String registerAndGetAccountId() {
        RegistrationPage registrationPage = new RegistrationPage(driver());
        Customer customer = CustomerFactory.randomCustomer();
        registrationPage.open();
        registrationPage.register(customer);
        Assert.assertTrue(registrationPage.isRegistrationSuccessful());

        AccountOverviewPage overviewPage = new AccountOverviewPage(driver());
        overviewPage.open();
        return overviewPage.getAccountIds().get(0);
    }

    @Test(description = "A loan well within available funds is approved and opens a new account")
    public void loanWithinFundsIsApproved() {
        String accountId = registerAndGetAccountId();

        RequestLoanPage requestLoanPage = new RequestLoanPage(driver());
        requestLoanPage.open();
        requestLoanPage.apply("1000", "50", accountId);

        Assert.assertTrue(requestLoanPage.isApproved());
        Assert.assertTrue(requestLoanPage.getNewAccountId().matches("\\d+"));
    }

    @Test(description = "A loan far exceeding available funds is denied with a clear reason")
    public void loanExceedingFundsIsDenied() {
        String accountId = registerAndGetAccountId();

        RequestLoanPage requestLoanPage = new RequestLoanPage(driver());
        requestLoanPage.open();
        requestLoanPage.apply("100000", "10", accountId);

        Assert.assertFalse(requestLoanPage.isApproved());
        Assert.assertEquals(requestLoanPage.getDenialReason(),
                "We cannot grant a loan in that amount with your available funds.");
    }

    @Test(description = "Independently of ParaBank's approve/deny decision, this project computes a real repayment schedule")
    public void computesIndependentRepaymentSchedule() {
        double emi = LoanCalculator.calculateEmi(1000, 12, 12);
        Assert.assertTrue(emi > 0);
        Assert.assertTrue(emi * 12 > 1000, "Total repayment should exceed principal once interest is included");
    }
}
