package com.qa.banking.pages;

import com.qa.banking.config.ConfigReader;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

/**
 * updateprofile.htm has NO password field at all -- confirmed live by
 * reading the full rendered form -- so there is no real "change password"
 * feature anywhere in ParaBank to drive. Only name/address/phone are
 * editable. Its "success" path is a genuine ParaBank implementation quirk:
 * the AJAX success callback is a documented no-op (their own code comment:
 * "Will always fail if the update succeeds because its trying to parse the
 * response as JSON"), and the real success signal instead arrives through
 * the error callback when status===200 -- confirmed live, this page object
 * only cares about the resulting #updateProfileResult visibility, not which
 * jQuery callback got there.
 */
public class UpdateProfilePage {

    private final WebDriver driver;

    public UpdateProfilePage(WebDriver driver) {
        this.driver = driver;
    }

    public void open() {
        driver.get(ConfigReader.baseUrl() + "/updateprofile.htm");
        new WebDriverWait(driver, Duration.ofSeconds(10))
                .until(d -> !d.findElement(By.name("customer.firstName")).getAttribute("value").isEmpty());
    }

    public void updateCity(String newCity) {
        var cityField = driver.findElement(By.name("customer.address.city"));
        cityField.clear();
        cityField.sendKeys(newCity);
        driver.findElement(By.cssSelector("input[type='button']")).click();

        new WebDriverWait(driver, Duration.ofSeconds(10))
                .until(ExpectedConditions.or(
                        ExpectedConditions.visibilityOfElementLocated(By.id("updateProfileResult")),
                        ExpectedConditions.visibilityOfElementLocated(By.id("updateProfileError"))));
    }

    public boolean isUpdateSuccessful() {
        return driver.findElement(By.id("updateProfileResult")).isDisplayed();
    }
}
