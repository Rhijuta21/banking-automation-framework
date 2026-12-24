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
