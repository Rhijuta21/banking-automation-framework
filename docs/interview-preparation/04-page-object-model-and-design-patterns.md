# Page Object Model & Design Patterns

How page objects, fixtures, and test-data factories are structured in
both stacks, and the specific design decisions that came from real bugs
rather than textbook POM theory.

---

**Q1. What's the actual contract a page object follows in this project, in both stacks?**

A constructor taking the driver/page, an `open()` method that navigates
AND waits for the page's real readiness signal (not just navigation
completion -- see Q2), action methods that perform one user-observable
step, and query methods that return plain values (strings, booleans,
small records) rather than leaking `WebElement`/`Locator` objects to
tests. Tests read like a sequence of real user actions and assertions on
plain data, never touching a raw selector.

**Q2. Why does almost every `open()` method in this project do more than `driver.get(url)` / `page.goto(url)`?**

Because ParaBank's pages are AJAX-driven, not server-rendered on load --
`overview.htm`, `transfer.htm`, `requestloan.htm`, `findtrans.htm`, and
`openaccount.htm` all populate their real content (account options,
transaction rows) via a client-side call AFTER the initial HTML loads.
An `open()` that returns as soon as `goto()`/`get()` resolves hands the
test a page that looks loaded but isn't actually ready, which is exactly
the class of bug this project hit and fixed repeatedly (see docs 1 and 2
for the specific `<option>`-visibility and AJAX-timing incidents). Every
`open()` here waits for the real content, not just the navigation event.

**Q3. Describe the `Customer` record/interface and why its factory function is the only place test data gets generated.**

`Customer` (a Java `record` / TS `interface`) holds exactly the fields
ParaBank's registration form needs. `CustomerFactory.randomCustomer()` /
`randomCustomer()` is the single place that generates a fresh one,
specifically so the one hard constraint discovered the hard way --
`CUSTOMER.USERNAME` is `VARCHAR(20)` -- is enforced in exactly one spot.
No test ever builds a `Customer` by hand with inline literal field
values for anything that needs to be unique.

**Q4. Walk through the exact bug in the original username-generation logic, and why it was so hard to diagnose from the symptom alone.**

The original TypeScript factory built usernames as `qa_user_` + `Date.now()`
+ a random suffix -- 24+ characters, well over the column's 20-char
limit. The symptom was a flatly misleading "This username already
exists." error for usernames that had never been used before, on a
completely fresh registration in a brand-new browser context. The real
mechanism: the value silently truncates server-side to fit the column,
and since `Date.now()`'s leading digits barely change within one test
session, many generated usernames truncated to the SAME 20-character
prefix and collided with each other on the real uniqueness check -- a
genuine duplicate at the DB level, just not the duplicate the error
message implied. Confirmed by directly querying the HSQLDB `customer`
table and finding only 8 real rows, none matching the "already existing"
username the test had supposedly collided with. The fix: a short,
high-entropy suffix kept well under 20 characters.

**Q5. Why does this project generate a brand-new `SimulatedOtpService`/`SimulatedLockoutService` instance per test rather than a shared singleton?**

Each instance's internal state (`attempts`, `locked`) models ONE user's
security-gate session. A shared singleton across tests would leak
lockout state between unrelated tests run in the same process -- Test A
intentionally locking its gate would then make Test B start out already
locked, for no reason related to Test B's own scenario. Per-test
instantiation keeps each test's state genuinely isolated, the same
reasoning that makes `ThreadLocal<WebDriver>` necessary for the driver
itself (doc 1, Q2).

**Q6. What's the Playwright fixture pattern used in `fixtures/pages.ts`, and what problem does it solve compared to `new RegistrationPage(page)` inline in every test?**

`base.extend<Pages>({...})` registers each page object as a fixture keyed
by name, so a test simply destructures `{ registrationPage, transferPage }`
from its callback parameters and Playwright constructs them lazily, only
for the fixtures a given test actually requests. This avoids every test
file repeating the same `new XPage(page)` boilerplate, and -- more
importantly -- means adding a new page object (as this project did
incrementally across Workflows 1 through 6) is a one-line addition to the
fixture file, not a search-and-add across every existing test.

**Q7. Why does `RequestLoanPage` deliberately NOT expose any EMI/amortization methods, even though `finance/loanCalculator.ts` lives in the same project?**

Because `RequestLoanPage` drives ParaBank's real loan-application UI,
and ParaBank's real response has no interest-rate or repayment-schedule
concept at all (confirmed: its AJAX response is only
`{loanProviderName, approved, accountId, message}`). Keeping the EMI
calculator as a separate, standalone module with its own test file
(`loanCalculator.spec.ts` / `LoanCalculatorTest.java`) makes the boundary
structural, not just a comment: a reviewer can't accidentally call a
"calculate EMI" method on the page object and assume it's testing
something ParaBank itself computes.

**Q8. This project ended up with THREE separate instances of the same bug class (a one-shot `isVisible()`/`isDisplayed()` check racing an async DOM update) across `RegistrationPage`, `TransferPage`, and `LoginPage`. Why wasn't the first fix generalized into a shared base-page helper immediately?**

Each instance was found and fixed independently, as different workflows
were built in sequence (Workflows 1, 3, then 6) -- genuinely the honest
account, not a tidied-up narrative. In hindsight, a shared
`waitForOneOf(locatorA, locatorB)` helper in a base page class, built
after the FIRST occurrence, would have prevented the second and third.
This is a concrete example of the tradeoff between fixing the immediate
bug fastest versus stopping to generalize -- worth recognizing explicitly
as a real lesson rather than silently pretending the pattern was designed
in from the start.

**Q9. Why does `LoanCalculator`/`loanCalculator.ts` take `annualInterestRatePercent` as a parameter rather than hardcoding a rate, given ParaBank itself has no concept of interest rate at all?**

Because it's an independent financial calculation this project adds on
top, not a value read from or validated against ParaBank -- there's
nothing to hardcode against. Taking rate and tenure as parameters, tested
against a known published reference EMI value (P=100,000 at 10% annual
over 12 months ≈ 8791.59) and against mathematical invariants (schedule
sums to the original principal with zero residual balance, zero-interest
splits evenly), makes the module's correctness independently verifiable
without depending on any external system's behavior at all.

**Q10. Why do both `TransferPage`'s `submitTransferToNonexistentAccount()` methods (Java and TS) use the SAME literal bogus account ID (`999999999`) rather than a randomly generated one per test run?**

Because the specific VALUE of a guaranteed-nonexistent ID doesn't need to
be unique -- unlike a username (which must be unique to be a MEANINGFUL
test of the real uniqueness constraint), "an account ID that doesn't
exist" is true for any sufficiently large literal and stays true
regardless of how many times the suite runs or how many real accounts
accumulate in the test database over time. Using a fixed literal here
also makes the test's intent immediately legible on read, rather than
obscuring a simple "doesn't exist" fact behind a generator call.
