package com.qa.banking.pages;

import com.qa.banking.config.ConfigReader;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.Select;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

/**
 * requestloan.htm is a single-page AJAX widget (POST to
 * services_proxy/bank/requestLoan) -- confirmed live. ParaBank's real
 * approve/deny decision is a genuine, non-trivial business rule (the
 * "Available Funds" loan processor, configured in admin.htm with a 20%
 * threshold) -- confirmed live with concrete cases against a $515.50
 * balance: amount=100/downPayment=100 -> Approved; amount=1000/downPayment=50
 * -> Approved; amount=100000/downPayment=10 -> Denied ("We cannot grant a
 * loan in that amount with your available funds."). This class drives that
 * real decision; it does NOT compute EMI/amortization -- ParaBank has no
 * such feature (confirmed: the response has no interest/schedule fields at
 * all, just approved/denied + a new account on approval). EMI/amortization
 * is a separate, clearly-labeled module this project adds on top (see
 * com.qa.banking.finance.LoanCalculator) -- see Phase 1 proposal, section 9.
 */
public class RequestLoanPage {

    private final WebDriver driver;

    public RequestLoanPage(WebDriver driver) {
        this.driver = driver;
    }

    public void open() {
        driver.get(ConfigReader.baseUrl() + "/requestloan.htm");
        new WebDriverWait(driver, Duration.ofSeconds(10))
                .until(d -> new Select(d.findElement(By.id("fromAccountId"))).getOptions().size() > 0);
    }

    public void apply(String amount, String downPayment, String fromAccountId) {
        driver.findElement(By.id("amount")).sendKeys(amount);
        driver.findElement(By.id("downPayment")).sendKeys(downPayment);
        new Select(driver.findElement(By.id("fromAccountId"))).selectByValue(fromAccountId);
        driver.findElement(By.cssSelector("input[type='button']")).click();

        new WebDriverWait(driver, Duration.ofSeconds(10))
                .until(ExpectedConditions.or(
                        ExpectedConditions.visibilityOfElementLocated(By.id("requestLoanResult")),
                        ExpectedConditions.visibilityOfElementLocated(By.id("requestLoanError"))));
    }

    public boolean isApproved() {
        return driver.findElement(By.id("loanStatus")).getText().trim().equals("Approved");
    }

    public String getDenialReason() {
        return driver.findElement(By.cssSelector("#loanRequestDenied p.error")).getText().trim();
    }

    public String getNewAccountId() {
        return driver.findElement(By.id("newAccountId")).getText().trim();
    }
}
