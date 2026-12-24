package com.qa.banking.pages;

import com.qa.banking.config.ConfigReader;
import com.qa.banking.testdata.Customer;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;

/**
 * ParaBank's register.htm has TWO forms on the page: the left-nav "Customer
 * Login" form and the #customerForm registration form, and BOTH have an
 * input[type=submit]. Submitting via an unscoped input[type=submit] selector
 * hits the login form's "Log In" button instead and lands on an unrelated
 * "Please enter a username and password" error -- confirmed live. Every
 * locator here is scoped under #customerForm to avoid that.
 *
 * On success, ParaBank forwards (not redirects) back to the same
 * register.htm URL and renders a "Customer Created" title + a "Welcome
 * <name>" banner -- there is no URL change to assert on, unlike typical
 * redirect-after-POST flows.
 */
public class RegistrationPage {

    private final WebDriver driver;

    public RegistrationPage(WebDriver driver) {
        this.driver = driver;
    }

    public void open() {
        driver.get(ConfigReader.baseUrl() + "/register.htm");
    }

    public void register(Customer customer) {
        driver.findElement(By.name("customer.firstName")).sendKeys(customer.firstName());
        driver.findElement(By.name("customer.lastName")).sendKeys(customer.lastName());
        driver.findElement(By.name("customer.address.street")).sendKeys(customer.street());
        driver.findElement(By.name("customer.address.city")).sendKeys(customer.city());
        driver.findElement(By.name("customer.address.state")).sendKeys(customer.state());
        driver.findElement(By.name("customer.address.zipCode")).sendKeys(customer.zipCode());
        driver.findElement(By.name("customer.phoneNumber")).sendKeys(customer.phoneNumber());
        driver.findElement(By.name("customer.ssn")).sendKeys(customer.ssn());
        driver.findElement(By.name("customer.username")).sendKeys(customer.username());
        driver.findElement(By.name("customer.password")).sendKeys(customer.password());
        driver.findElement(By.name("repeatedPassword")).sendKeys(customer.password());
        driver.findElement(By.cssSelector("#customerForm input[type='submit']")).click();
    }

    public boolean isRegistrationSuccessful() {
        return driver.getTitle().contains("Customer Created")
                && driver.findElement(By.cssSelector("p.smallText")).getText().contains("Welcome");
    }

    public String getErrorText() {
        return driver.findElement(By.className("error")).getText();
    }
}
