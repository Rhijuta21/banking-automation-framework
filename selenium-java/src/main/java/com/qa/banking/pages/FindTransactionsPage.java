package com.qa.banking.pages;

import com.qa.banking.config.ConfigReader;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

/**
 * findtrans.htm offers four independent search modes (by transaction ID,
 * by date, by date range, by amount), each its own button hitting a
 * different AJAX endpoint -- confirmed live by reading the rendered page
 * source. A 404 from the underlying REST call renders an EMPTY results
 * table (not the error state) -- confirmed live -- so "no matches" and
 * "the account genuinely has no transactions" both look the same as an
 * empty #transactionBody, which this page object surfaces as-is rather
 * than conflating with a real error.
 */
public class FindTransactionsPage {

    public record TransactionRow(String date, String description, String debit, String credit) {}

    private final WebDriver driver;

    public FindTransactionsPage(WebDriver driver) {
        this.driver = driver;
    }

    public void open() {
        driver.get(ConfigReader.baseUrl() + "/findtrans.htm");
        new WebDriverWait(driver, Duration.ofSeconds(10))
                .until(d -> !d.findElements(By.cssSelector("#accountId option")).isEmpty());
    }

    public void searchByDateRange(String fromDateMMDDYYYY, String toDateMMDDYYYY) {
        driver.findElement(By.id("fromDate")).sendKeys(fromDateMMDDYYYY);
        driver.findElement(By.id("toDate")).sendKeys(toDateMMDDYYYY);
        driver.findElement(By.id("findByDateRange")).click();

        new WebDriverWait(driver, Duration.ofSeconds(10))
                .until(ExpectedConditions.or(
                        ExpectedConditions.visibilityOfElementLocated(By.id("resultContainer")),
                        ExpectedConditions.visibilityOfElementLocated(By.id("errorContainer"))));
    }

    public boolean isErrorShown() {
        return driver.findElement(By.id("errorContainer")).isDisplayed();
    }

    public List<TransactionRow> getTransactionRows() {
        List<TransactionRow> result = new ArrayList<>();
        List<WebElement> rows = driver.findElements(By.cssSelector("#transactionBody tr"));

        for (WebElement row : rows) {
            List<WebElement> cells = row.findElements(By.tagName("td"));
            result.add(new TransactionRow(
                    cells.get(0).getText().trim(),
                    cells.get(1).getText().trim(),
                    cells.get(2).getText().trim(),
                    cells.get(3).getText().trim()));
        }

        return result;
    }
}
