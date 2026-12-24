# Selenium WebDriver Fundamentals

Grounded in `selenium-java/` -- a ThreadLocal-driver, Page Object Model
framework driving six full ParaBank banking workflows.

---

**Q1. This project found that clicking `input[type="submit"]` on `register.htm` hit the wrong form. What happened, and how was it fixed?**

`register.htm` renders TWO forms on the same page: the sidebar "Customer
Login" form and the `#customerForm` registration form, and both forms
have an `input[type="submit"]`. An unscoped `By.cssSelector("input[type='submit']")`
resolves to the FIRST match in document order, which is the login form's
"Log In" button -- confirmed live by watching the test land on an
unrelated "Please enter a username and password" error instead of a
successful registration. The fix scopes every registration-form locator
under `#customerForm` (e.g. `By.cssSelector("#customerForm input[type='submit']")`),
so the login form's identical-looking button is never a candidate.

**Q2. Why does `AccountOverviewPage.open()` wait on `#accountTable tbody tr td:first-child a` instead of just navigating and returning?**

`overview.htm`'s account rows are injected by a client-side AJAX call
after the page loads (`GET services_proxy/bank/customers/{id}/accounts`),
not server-rendered -- the initial HTML has an empty `<tbody>`. A test
that reads `getAccountIds()` immediately after `driver.get()` would see
zero rows most of the time, not because the account doesn't exist but
because the AJAX call hadn't resolved yet. The explicit
`WebDriverWait(...).until(d -> !d.findElements(...).isEmpty())` waits for
the real signal (at least one row rendered) rather than a fixed sleep.

**Q3. What's the difference between `isDisplayed()` checked once versus wrapped in a `WebDriverWait`, and where did this project get bitten by the difference?**

`isDisplayed()` is a point-in-time check -- true or false at the instant
it's called, with no retry. `TransferPage.isErrorShown()` originally
called `driver.findElement(By.id("showError")).isDisplayed()` directly
after a form submit, which is itself an AJAX call; the check frequently
ran before the AJAX response had updated the DOM, reading the pre-submit
state and reporting `false` even though the error banner rendered
correctly a moment later. The fix wraps the read in
`WebDriverWait(...).until(ExpectedConditions.or(visibilityOfElementLocated(showResult), visibilityOfElementLocated(showError)))`
first, so the method only reads state once one of the two possible
outcomes has actually appeared.

**Q4. Why does `OpenAccountPage` use `Select` (`org.openqa.selenium.support.ui.Select`) instead of clicking dropdown options directly?**

ParaBank's account-type and from-account controls are real HTML
`<select>` elements, not custom JS-driven dropdowns. `Select` wraps the
W3C `<select>`/`<option>` model directly (`selectByValue`,
`getOptions()`), which is both more reliable and more readable than
simulating clicks on individual `<option>` elements -- the latter is
also unreliable cross-browser for a separate reason (see doc 2, Q6: an
`<option>` has no rendered box outside an opened dropdown in any engine).

**Q5. Describe the Workflow 3 test design and what made "failed-transaction reversal" genuinely testable against ParaBank, given it has no insufficient-funds check.**

Confirmed live: transferring $999,999 from a $515.50 account succeeds
with no validation at all -- that path can't produce a failure to test
reversal against. A transfer to a non-existent destination account ID
DOES genuinely fail (ParaBank's internal AJAX proxy throws an unhandled
500), and critically, direct HSQLDB inspection after the failed attempt
confirmed the source account's balance and transaction count are both
unchanged -- the transfer really is transactional, just with a poor error
page. The test asserts that real integrity guarantee via both the UI
(`AccountOverviewPage.getBalanceText()`) and a DB-level check
(`DbHelper.getAccountBalance`), not a simulated failure.

**Q6. Why does `BaseTest.tearDown()` capture a screenshot only on `ITestResult.FAILURE`, not on every test?**

Capturing on every run would be pure overhead (disk I/O, CI artifact
size) for tests that already demonstrate their own correctness via
passing assertions. A screenshot is only diagnostically useful at the
moment something went wrong and the browser state that caused it is
about to be torn down -- `DriverFactory.quitDriver()` runs immediately
after in the same `@AfterMethod`, so the screenshot in the failure branch
is the last chance to see what the page actually looked like.

**Q7. What problem does `WebDriverManager.chromedriver().setup()` solve, and why does it matter for this project's CI specifically?**

Keeping a `chromedriver`/`geckodriver` binary on PATH in sync with the
locally installed browser version is a manual, constantly-breaking chore
(Chrome auto-updates; a pinned driver binary doesn't). `WebDriverManager`
resolves and caches the matching driver version at runtime instead, which
is exactly why `nightly-regression.yml`'s `selenium-cross-browser` job can
run against whatever Chrome/Firefox version the GitHub-hosted runner
happens to ship without the pipeline needing to track driver versions
itself.

**Q8. Why does `DriverFactory` only call `window().maximize()` when NOT headless?**

`maximize()` is unreliable in headless mode -- it can silently leave a
small default viewport. Headless Chrome instead gets an explicit
`--window-size=1440,900`, a deterministic value that doesn't depend on
`maximize()` actually working, consistent across whatever the CI runner's
display server defaults to.

**Q9. Workflow 2's `TransferPage.submitTransferToNonexistentAccount()` uses a `JavascriptExecutor` to inject a DOM option rather than a UI control. Why was that necessary, and is it still testing something real?**

ParaBank's `#toAccountId` `<select>` only ever lists the logged-in
customer's own real accounts -- there's no UI affordance to pick a
non-existent destination, by design (you can't select what isn't there).
The JS injection (`appendChild` a new `<option>`, set `.value`) mirrors
exactly what a malicious or buggy client could still POST directly to the
real AJAX endpoint bypassing the UI entirely, which is precisely the
scenario Workflow 3 needs to exercise. It's still testing ParaBank's real
server-side handling of that input -- only the *path* to constructing the
request is synthetic, not the response being asserted on.

**Q10. What does `DbHelper.query()` actually invoke under the hood, and why not connect to HSQLDB directly from the JVM running the tests?**

It shells out via `ProcessBuilder` to `docker exec banking-qa-parabank java
-cp /tmp:<container's own hsqldb jar> SqlRunner "<sql>"` -- reusing a
single shared `SqlRunner.java` source file also compiled and used by the
TypeScript stack's `database-validation/db.ts`. Querying through the
container avoids any dependency on a host-machine Maven cache for the
HSQLDB driver jar (ParaBank's own WAR already bundles the exact driver
version it needs), which matters for reproducibility: the same command
works identically on any machine that can run `docker exec`, with no
local JDBC setup required at all.
