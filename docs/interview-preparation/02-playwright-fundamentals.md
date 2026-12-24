# Playwright Fundamentals

Grounded in `playwright-typescript/` -- a fixture-based Page Object Model
framework driving the same six ParaBank workflows as the Java stack, plus
`api-tests/` (REST+SOAP, no browser) built on the same test runner.

---

**Q1. This project's `playwright.config.ts` originally set `baseURL: 'http://localhost:8081/parabank'` (no trailing slash) and every page object called `page.goto('/register.htm')` (leading slash). What broke, and why?**

Playwright joins a relative `goto()` path against `baseURL` the same way
`new URL(path, base)` does in a browser: a path starting with `/` is
treated as *absolute* and replaces the base URL's entire existing path,
not appended to it. `'/register.htm'` against `'http://localhost:8081/parabank'`
resolved to `http://localhost:8081/register.htm` -- dropping `/parabank`
entirely -- which produced a real Tomcat 404, confirmed live by reading
the page snapshot at failure time. The fix was two-sided: `baseURL` keeps
a trailing slash (`'.../parabank/'`), and every page object uses a
relative path with no leading slash (`'register.htm'`), so Playwright's
join behaves like appending rather than replacing.

**Q2. Why does `RegistrationPage.isRegistrationSuccessful()` check for a visible `h1.title` containing "Welcome" instead of `page.title()` containing "Customer Created"?**

Both were tried. `page.title()` worked reliably in Chromium and Firefox
but failed intermittently in WebKit -- confirmed live via the page
snapshot at a WebKit failure, which showed the real success heading
("Welcome qa_wbrwr3uq") and confirmation paragraph already rendered in
the body while `document.title` still read the old pre-submit value.
WebKit's title-property update can lag slightly behind the rendered DOM
immediately after a form POST. The rendered confirmation heading is the
more authoritative, cross-browser-consistent signal.

**Q3. A later fix changed `isRegistrationSuccessful()`'s locator check from a one-shot `isVisible()` to a bounded `waitFor({state: 'visible', timeout: 5000})`. What's the difference, and why did it matter even after fixing Q2?**

`isVisible()` is a point-in-time snapshot -- it returns `false`
immediately if the element isn't visible *right now*, with no retry.
Even after switching to the heading-based check, WebKit intermittently
failed (confirmed: ~1 in 5 runs) because the DOM update itself hadn't
quite finished by the exact microtask the check ran in.
`locator.waitFor()` retries internally up to its timeout instead of
checking once, absorbing that small, genuine timing variance without
introducing an arbitrary fixed sleep.

**Q4. Workflow 2's OTP test needed a real server-side error for "an incorrect OTP blocks the transfer," but ParaBank has no OTP concept. How does the test avoid a logical gap -- isn't it just testing its own mock?**

Yes, deliberately, and it says so in the code: the OTP gate
(`SimulatedOtpService`) runs entirely client-side in the test, BEFORE any
real ParaBank call is made, and the "incorrect OTP" test explicitly does
NOT call `transferPage.submitTransfer()` in that branch -- mirroring how
a real app would reject the request server-side before it ever reaches
the banking logic. The test demonstrates OTP-gate test design (issue,
verify, lock-after-N-attempts), clearly separated in comments from the
transfer mechanics it gates, which ARE tested against the real app
elsewhere in the same file.

**Q5. `OpenAccountPage.open()` originally did `page.waitForSelector('#fromAccountId option')` (default state) and hung the full 45s timeout in every browser. What was actually wrong?**

The default wait state is `'visible'`. An `<option>` element has no
rendered bounding box outside an opened `<select>` dropdown in ANY
browser engine -- it genuinely never satisfies a visibility check while
the dropdown is closed, which is its normal state. The `<select>` itself
was visible with its option correctly populated (confirmed live via
`boundingBox()`/`isVisible()` checks directly on `#fromAccountId`), but
waiting on the child `<option>`'s visibility was the wrong condition
entirely. The fix uses `{ state: 'attached' }` instead -- present in the
DOM, which is what actually indicates the AJAX-populated option is ready
to be selected.

**Q6. Why can't you fix the above by just switching to a longer timeout?**

Because the condition being waited for (`<option>` visible) is never
going to become true, regardless of how long you wait -- it's not a slow
async operation, it's a category error about what "visible" means for
that element type. A longer timeout only delays discovering the same
permanent failure; the fix has to change WHAT is being waited for, not
how long.

**Q7. How does `api-tests/`'s `playwright.config.ts` differ structurally from `playwright-typescript/`'s, and why?**

No `projects` array (no browser engines at all) -- every test drives
`playwright.request.newContext()` directly via the `api` fixture in
`fixtures/apiClient.ts`. Since there's no REST "create customer" endpoint
(confirmed via ParaBank's own WADL), `registerFreshCustomer()` replicates
the real `register.htm` GET-then-POST flow using the SAME
`APIRequestContext` (which maintains its own cookie jar, exactly like a
browser would) so the session-bound `customerForm` Spring attribute binds
correctly, then switches to the real, stateless public REST API
(`services/bank/*`) for everything after.

**Q8. The API suite's fixture sets `extraHTTPHeaders: { Accept: 'application/json' }` on every request context. What would happen without it, and how was that discovered?**

Confirmed live via a direct `Invoke-WebRequest` call with no Accept
header: ParaBank's REST layer defaults to XML, not JSON, despite its own
WADL listing `application/json` as an available representation for every
endpoint. Every test originally called `.json()` on responses assuming
JSON by default; without the header, `.json()` would throw trying to
parse an XML document as JSON. Setting the header once at the fixture
level means every individual test's `.json()` call just works, rather
than repeating the header on every single request.

**Q9. Why does `TransferPage.isErrorShown()` (and `LoginPage.isLoginError()`, fixed later for the same reason) use `Promise.race([waitForSelector(showResult), waitForSelector(showError)])` instead of just awaiting the error selector directly?**

Awaiting only the error selector would hang the full timeout on the
*success* path, where `#showError` never appears at all. Racing both
possible outcomes resolves as soon as whichever one actually happens,
then a plain `isVisible()` check distinguishes which one it was --
correct and fast in both the success and failure cases, rather than
correct in only one of them.

**Q10. What's the actual mechanism Node uses to run `ai-agentic-testing/src/failureAnalyzer.ts` directly with `node src/failureAnalyzer.ts`, with no build step and no `ts-node`/`tsx` dependency?**

Node's native TypeScript support (stable since Node 23, confirmed
available here on Node 25) strips type annotations at load time without
type-checking them -- it's not a full compiler, just enough to let valid
TypeScript syntax run as JavaScript. This is why the tool has zero
`devDependencies` of its own: it's meant to be runnable standalone in any
CI job or by a reviewer with nothing installed beyond a recent Node, with
no separate build artifact to go stale.
