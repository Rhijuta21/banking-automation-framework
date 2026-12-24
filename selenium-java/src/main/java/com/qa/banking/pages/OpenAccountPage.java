package com.qa.banking.pages;

import com.qa.banking.config.ConfigReader;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

/**
 * A fresh registration only comes with one CHECKING account, so any test
 * that needs two distinct accounts (e.g. a transfer between accounts) must
 * open a second one first -- confirmed live (new customer had exactly
 * account #13566; opening SAVINGS here produced #13677).
 */
public class OpenAccountPage {

    private final WebDriver driver;

    public OpenAccountPage(WebDriver driver) {
        this.driver = driver;
    }

    public void open() {
        driver.get(ConfigReader.baseUrl() + "/openaccount.htm");
    }

    public static final String CHECKING = "0";
    public static final String SAVINGS = "1";

    /** Returns the new account's ID once the AJAX create-account call resolves. */
    public String openNewAccount(String accountTypeValue, String fromAccountId) {
        new org.openqa.selenium.support.ui.Select(driver.findElement(By.id("type")))
                .selectByValue(accountTypeValue);
        new org.openqa.selenium.support.ui.Select(driver.findElement(By.id("fromAccountId")))
                .selectByValue(fromAccountId);
        driver.findElement(By.cssSelector("input[type='button']")).click();

        new WebDriverWait(driver, Duration.ofSeconds(15))
                .until(ExpectedConditions.visibilityOfElementLocated(By.id("newAccountId")));

        return driver.findElement(By.id("newAccountId")).getText().trim();
    }
}
