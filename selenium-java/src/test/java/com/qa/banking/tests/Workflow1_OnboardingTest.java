package com.qa.banking.tests;

import com.qa.banking.base.BaseTest;
import com.qa.banking.pages.RegistrationPage;
import com.qa.banking.testdata.Customer;
import com.qa.banking.testdata.CustomerFactory;
import org.testng.Assert;
import org.testng.annotations.Test;

public class Workflow1_OnboardingTest extends BaseTest {

    @Test(description = "A new customer can register and is auto-logged in to the accounts overview")
    public void customerCanRegisterSuccessfully() {
        RegistrationPage registrationPage = new RegistrationPage(driver());
        Customer customer = CustomerFactory.randomCustomer();

        registrationPage.open();
        registrationPage.register(customer);

        Assert.assertTrue(registrationPage.isRegistrationSuccessful(),
                "Expected the 'Customer Created' confirmation with a Welcome banner");
    }

    @Test(description = "Registering with an already-used username is rejected with a clear error")
    public void duplicateUsernameIsRejected() {
        RegistrationPage registrationPage = new RegistrationPage(driver());
        Customer first = CustomerFactory.randomCustomer();

        registrationPage.open();
        registrationPage.register(first);
        Assert.assertTrue(registrationPage.isRegistrationSuccessful());

        // Re-register with the same username, different everything else.
        Customer duplicate = new Customer(
                "Other", "Person", "1 St", "City", "NY", "10001",
                "5559990000", "999-99-9999", first.username(), "DifferentPass123!");

        registrationPage.open();
        registrationPage.register(duplicate);

        Assert.assertEquals(registrationPage.getErrorText(), "This username already exists.");
    }
}
