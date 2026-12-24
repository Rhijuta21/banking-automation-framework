package com.qa.banking.pages;

import com.qa.banking.config.ConfigReader;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;
import java.util.List;
import java.util.stream.Collectors;

public class AccountOverviewPage {

    private final WebDriver driver;

    public AccountOverviewPage(WebDriver driver) {
        this.driver = driver;
    }

    public void open() {
        driver.get(ConfigReader.baseUrl() + "/overview.htm");
        new WebDriverWait(driver, Duration.ofSeconds(10))
                .until(d -> !d.findElements(By.cssSelector("#accountTable tbody tr td:first-child a")).isEmpty());
    }

    /** Account IDs listed in the overview table, in display order. */
    public List<String> getAccountIds() {
        return driver.findElements(By.cssSelector("#accountTable tbody tr td:first-child a"))
                .stream()
                .map(e -> e.getText().trim())
                .collect(Collectors.toList());
    }

    /** Balance text as rendered (e.g. "$515.50") for the account at the given row index (0-based). */
    public String getBalanceText(int rowIndex) {
        return driver.findElements(By.cssSelector("#accountTable tbody tr"))
                .get(rowIndex)
                .findElements(By.tagName("td"))
                .get(1)
                .getText()
                .trim();
    }

    public String getBalanceText() {
        return getBalanceText(0);
    }
}
