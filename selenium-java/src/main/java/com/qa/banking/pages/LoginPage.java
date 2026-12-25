package com.qa.banking.pages;

import com.qa.banking.config.ConfigReader;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

public class LoginPage {

    private final WebDriver driver;

    public LoginPage(WebDriver driver) {
        this.driver = driver;
    }

    public void open() {
        driver.get(ConfigReader.baseUrl() + "/index.htm");
    }

    public void login(String username, String password) {
        driver.findElement(By.name("username")).sendKeys(username);
        driver.findElement(By.name("password")).sendKeys(password);
        driver.findElement(By.cssSelector(".login input[type='submit']")).click();
    }

    public boolean isLoginError() {
        // Must wait, not check once -- confirmed live: this intermittently
        // failed in CI (a genuinely slower/headless Chrome + CDP-version
        // mismatch environment) with an instant findElements() check,
        // the same class of bug fixed in the TypeScript LoginPage and in
        // TransferPage.isErrorShown() here, just not yet applied to this
        // file.
        try {
            new WebDriverWait(driver, Duration.ofSeconds(10))
                    .until(d -> !d.findElements(By.className("error")).isEmpty());
            return true;
        } catch (org.openqa.selenium.TimeoutException e) {
            return false;
        }
    }

    public String getErrorText() {
        return driver.findElement(By.className("error")).getText();
    }
}
