package com.qa.banking.tests;

import com.qa.banking.base.BaseTest;
import com.qa.banking.config.ConfigReader;
import com.qa.banking.pages.AccountOverviewPage;
import com.qa.banking.pages.LoginPage;
import com.qa.banking.pages.RegistrationPage;
import com.qa.banking.pages.UpdateProfilePage;
import com.qa.banking.security.SimulatedLockoutService;
import com.qa.banking.testdata.Customer;
import com.qa.banking.testdata.CustomerFactory;
import org.openqa.selenium.By;
import org.testng.Assert;
import org.testng.annotations.Test;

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
public class Workflow6_AccountSecurityTest extends BaseTest {

    @Test(description = "A customer can update their contact info")
    public void customerCanUpdateContactInfo() {
        RegistrationPage registrationPage = new RegistrationPage(driver());
        Customer customer = CustomerFactory.randomCustomer();
        registrationPage.open();
        registrationPage.register(customer);
        Assert.assertTrue(registrationPage.isRegistrationSuccessful());

        UpdateProfilePage updateProfilePage = new UpdateProfilePage(driver());
        updateProfilePage.open();
        updateProfilePage.updateCity("Newtown");

        Assert.assertTrue(updateProfilePage.isUpdateSuccessful());
    }

    @Test(description = "An invalid login is rejected without revealing whether the username exists")
    public void invalidLoginDoesNotRevealUsernameExistence() {
        LoginPage loginPage = new LoginPage(driver());
        loginPage.open();
        loginPage.login("definitely_nonexistent_user", "wrongpass");

        Assert.assertTrue(loginPage.isLoginError());
        Assert.assertEquals(loginPage.getErrorText(), "The username and password could not be verified.");
    }

    @Test(description = "Clearing the session cookie requires logging in again to reach a protected page")
    public void clearedSessionRequiresReLogin() {
        RegistrationPage registrationPage = new RegistrationPage(driver());
        Customer customer = CustomerFactory.randomCustomer();
        registrationPage.open();
        registrationPage.register(customer);
        Assert.assertTrue(registrationPage.isRegistrationSuccessful());

        AccountOverviewPage overviewPage = new AccountOverviewPage(driver());
        overviewPage.open();
        Assert.assertFalse(overviewPage.getAccountIds().isEmpty());

        // Simulates session expiry without waiting out Tomcat's real timeout.
        driver().manage().deleteAllCookies();

        driver().get(ConfigReader.baseUrl() + "/overview.htm");
        // Case-insensitive: the sidebar heading's visible text is
        // CSS-uppercased (text-transform), which WebElement.getText()
        // reflects since it returns rendered text, not raw DOM content --
        // Playwright's text locator matches on the unstyled DOM text
        // instead, which is why this only ever broke on the Selenium side.
        Assert.assertTrue(driver().findElement(By.tagName("body")).getText().toLowerCase()
                        .contains("customer login"),
                "Expected the login sidebar to reappear once the session is cleared");
    }

    @Test(description = "The simulated lockout gate locks out after 3 consecutive failed logins")
    public void simulatedLockoutGateLocksAfterThreeFailedLogins() {
        SimulatedLockoutService lockout = new SimulatedLockoutService();
        LoginPage loginPage = new LoginPage(driver());

        for (int i = 0; i < 3; i++) {
            loginPage.open();
            loginPage.login("definitely_nonexistent_user", "wrongpass");
            Assert.assertTrue(loginPage.isLoginError());
            lockout.recordFailedAttempt();
        }

        Assert.assertTrue(lockout.isLocked());
        Assert.assertThrows(IllegalStateException.class, lockout::recordFailedAttempt);
    }
}
