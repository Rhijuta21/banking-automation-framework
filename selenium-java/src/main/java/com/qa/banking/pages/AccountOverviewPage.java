package com.qa.banking.pages;

import com.qa.banking.config.ConfigReader;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;

import java.util.List;
import java.util.stream.Collectors;

public class AccountOverviewPage {

    private final WebDriver driver;

    public AccountOverviewPage(WebDriver driver) {
        this.driver = driver;
    }

    public void open() {
        driver.get(ConfigReader.baseUrl() + "/overview.htm");
    }

    /** Account IDs listed in the overview table, in display order. */
    public List<String> getAccountIds() {
        return driver.findElements(By.cssSelector("#accountTable tbody tr td:first-child a"))
                .stream()
                .map(e -> e.getText().trim())
                .collect(Collectors.toList());
    }
}
