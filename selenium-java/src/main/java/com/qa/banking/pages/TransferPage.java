package com.qa.banking.pages;

import com.qa.banking.config.ConfigReader;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.Select;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

/**
 * transfer.htm is a single-page AJAX widget (POST to
 * services_proxy/bank/transfer, no page navigation) -- confirmed live by
 * reading the rendered page source. There is no OTP step anywhere in this
 * flow; ParaBank has no 2FA concept at all. The OTP gate in Workflow 2 is
 * deliberately layered in by the test itself (see
 * com.qa.banking.security.SimulatedOtpService) BEFORE calling submitTransfer
 * here, not scraped from any ParaBank page -- this class only drives
 * ParaBank's real transfer UI.
 */
public class TransferPage {

    private final WebDriver driver;

    public TransferPage(WebDriver driver) {
        this.driver = driver;
    }

    public void open() {
        driver.get(ConfigReader.baseUrl() + "/transfer.htm");
        new WebDriverWait(driver, Duration.ofSeconds(10))
                .until(d -> new Select(d.findElement(By.id("fromAccountId"))).getOptions().size() > 0);
    }

    public void submitTransfer(String amount, String fromAccountId, String toAccountId) {
        driver.findElement(By.id("amount")).sendKeys(amount);
        new Select(driver.findElement(By.id("fromAccountId"))).selectByValue(fromAccountId);
        new Select(driver.findElement(By.id("toAccountId"))).selectByValue(toAccountId);
        driver.findElement(By.cssSelector("#transferForm input[type='submit']")).click();
    }

    /**
     * ParaBank's #toAccountId select only ever lists the logged-in
     * customer's own accounts, so there is no UI control to pick a
     * non-existent destination -- this injects the option directly,
     * mirroring what a malicious/buggy client could still POST to the real
     * AJAX endpoint. Confirmed live: ParaBank responds with a generic
     * "internal error" page (no graceful validation message), but the
     * underlying transfer is transactional -- the source account's balance
     * is NOT debited despite the error. Real, reproducible ParaBank
     * behavior, not a simulation.
     */
    public void submitTransferToNonexistentAccount(String amount, String fromAccountId, String bogusToAccountId) {
        driver.findElement(By.id("amount")).sendKeys(amount);
        new Select(driver.findElement(By.id("fromAccountId"))).selectByValue(fromAccountId);
        ((org.openqa.selenium.JavascriptExecutor) driver).executeScript(
                "const sel = document.getElementById('toAccountId');" +
                "const opt = document.createElement('option');" +
                "opt.value = arguments[0]; opt.text = arguments[0];" +
                "sel.appendChild(opt); sel.value = arguments[0];",
                bogusToAccountId);
        driver.findElement(By.cssSelector("#transferForm input[type='submit']")).click();
    }

    public boolean isErrorShown() {
        new WebDriverWait(driver, Duration.ofSeconds(10))
                .until(ExpectedConditions.or(
                        ExpectedConditions.visibilityOfElementLocated(By.id("showResult")),
                        ExpectedConditions.visibilityOfElementLocated(By.id("showError"))));

        return driver.findElement(By.id("showError")).isDisplayed();
    }

    public boolean isTransferComplete() {
        new WebDriverWait(driver, Duration.ofSeconds(10))
                .until(ExpectedConditions.or(
                        ExpectedConditions.visibilityOfElementLocated(By.id("showResult")),
                        ExpectedConditions.visibilityOfElementLocated(By.id("showError"))));

        return driver.findElement(By.id("showResult")).isDisplayed();
    }

    public String getResultText() {
        return driver.findElement(By.cssSelector("#showResult p")).getText();
    }
}
