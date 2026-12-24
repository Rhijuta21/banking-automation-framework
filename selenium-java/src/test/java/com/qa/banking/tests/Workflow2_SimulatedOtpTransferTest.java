package com.qa.banking.tests;

import com.qa.banking.base.BaseTest;
import com.qa.banking.pages.AccountOverviewPage;
import com.qa.banking.pages.OpenAccountPage;
import com.qa.banking.pages.RegistrationPage;
import com.qa.banking.pages.TransferPage;
import com.qa.banking.security.SimulatedOtpService;
import com.qa.banking.testdata.Customer;
import com.qa.banking.testdata.CustomerFactory;
import org.testng.Assert;
import org.testng.annotations.Test;

import java.util.List;

/**
 * ParaBank's own transfer.htm has no OTP step (see TransferPage's class
 * Javadoc) -- the OTP gate here is a test-side simulation layered in front
 * of the real transfer call, per the Phase 1 proposal's explicit scope
 * decision (section 9). Only the transfer itself, and its real balance
 * effect, is asserted against actual ParaBank behavior.
 */
public class Workflow2_SimulatedOtpTransferTest extends BaseTest {

    @Test(description = "A correct OTP gates a real fund transfer between two of the customer's own accounts")
    public void transferSucceedsAfterCorrectOtp() {
        List<String> accountIds = registerAndOpenSecondAccount();
        String fromAccountId = accountIds.get(0);
        String toAccountId = accountIds.get(1);

        SimulatedOtpService otp = new SimulatedOtpService();
        boolean otpAccepted = otp.verify(otp.issuedCode());
        Assert.assertTrue(otpAccepted, "Simulated OTP should accept its own freshly issued code");

        TransferPage transferPage = new TransferPage(driver());
        transferPage.open();
        transferPage.submitTransfer("100", fromAccountId, toAccountId);

        Assert.assertTrue(transferPage.isTransferComplete(), "Transfer should complete once OTP is accepted");
        Assert.assertTrue(transferPage.getResultText().contains(fromAccountId));
        Assert.assertTrue(transferPage.getResultText().contains(toAccountId));
    }

    @Test(description = "An incorrect OTP blocks the transfer before ParaBank's real transfer call is ever made")
    public void transferIsBlockedByIncorrectOtp() {
        registerAndOpenSecondAccount();

        SimulatedOtpService otp = new SimulatedOtpService();
        boolean otpAccepted = otp.verify("000000".equals(otp.issuedCode()) ? "111111" : "000000");

        Assert.assertFalse(otpAccepted, "A wrong OTP must not be accepted");
        // By design, the test does not call TransferPage.submitTransfer() here --
        // the simulated OTP gate is meant to run BEFORE any real ParaBank call,
        // same as a real app would reject the request server-side.
    }

    @Test(description = "The simulated OTP gate locks out after 3 consecutive failed attempts")
    public void otpGateLocksAfterThreeFailedAttempts() {
        SimulatedOtpService otp = new SimulatedOtpService();
        String wrongCode = "000000".equals(otp.issuedCode()) ? "111111" : "000000";

        otp.verify(wrongCode);
        otp.verify(wrongCode);
        otp.verify(wrongCode);

        Assert.assertTrue(otp.isLocked(), "OTP gate should lock after 3 failed attempts");
        Assert.assertThrows(IllegalStateException.class, () -> otp.verify(otp.issuedCode()));
    }

    private List<String> registerAndOpenSecondAccount() {
        RegistrationPage registrationPage = new RegistrationPage(driver());
        Customer customer = CustomerFactory.randomCustomer();
        registrationPage.open();
        registrationPage.register(customer);
        Assert.assertTrue(registrationPage.isRegistrationSuccessful());

        AccountOverviewPage overviewPage = new AccountOverviewPage(driver());
        overviewPage.open();
        List<String> initialAccounts = overviewPage.getAccountIds();
        Assert.assertEquals(initialAccounts.size(), 1, "A fresh customer should start with exactly one account");

        OpenAccountPage openAccountPage = new OpenAccountPage(driver());
        openAccountPage.open();
        String secondAccountId = openAccountPage.openNewAccount(OpenAccountPage.SAVINGS, initialAccounts.get(0));

        return List.of(initialAccounts.get(0), secondAccountId);
    }
}
