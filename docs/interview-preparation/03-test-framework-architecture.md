# Test Framework Architecture

How the six top-level pieces of this project fit together, and the
reasoning behind keeping them as separate, independently runnable units
rather than one monolithic suite.

---

**Q1. Why does this project maintain two completely independent implementations of the same six workflows (Selenium Java and Playwright TypeScript) instead of one?**

It's a portfolio/skills-demonstration constraint, not a technical
requirement a real team would usually choose on its own merits -- real
projects typically pick one stack. Given that constraint, the two
implementations are built to genuinely mirror each other's real, verified
behavior (the same locators, the same discovered bugs, the same fixes)
rather than one being a thin reskin of the other -- every quirk found in
one stack (the register.htm dual-submit-button collision, the
`<option>`-visibility issue, the username-truncation bug) was verified to
also apply to, and was fixed in, the other.

**Q2. Describe the top-level layout of this repository and what belongs in each directory.**

`docker/` (ParaBank container + compose), `selenium-java/` and
`playwright-typescript/` (the two UI stacks, workflow-for-workflow
parity), `database-validation/` (DB ground-truth queries shared by both
stacks via a single compiled Java helper, `SqlRunner.java`), `api-tests/`
(REST+SOAP, Playwright-based, no browser), `ai-agentic-testing/`
(standalone failure-triage tool), `.github/` (CI workflows + the shared
`setup-parabank` composite action), and `docs/interview-preparation/`
(this knowledge base).

**Q3. Why is `database-validation/` its own top-level directory rather than living inside `playwright-typescript/`?**

Because it's genuinely shared, not TypeScript-specific: `SqlRunner.java`
(the actual query-running mechanism) is compiled and invoked by BOTH
`database-validation/db.ts` and `selenium-java`'s `DbHelper.java` --
reusing the exact same source file rather than maintaining two separate
JDBC-query implementations that could silently drift apart. Nesting it
inside one stack's folder would misrepresent that it's consumed by both.

**Q4. Why is `api-tests/` a separate workspace from `playwright-typescript/` rather than just more spec files in the same project?**

Different `playwright.config.ts` entirely -- no browser `projects` array
at all, since every test drives `APIRequestContext` directly. Keeping it
separate means `npx playwright test` inside `playwright-typescript/`
never accidentally launches a browser for a pure API assertion (wasted
time, and a category error -- there's no page to load), and CI can
install Playwright's browser binaries only for the suite that actually
needs them.

**Q5. What does the root `package.json`'s `workspaces` array actually do here, and what breaks without it?**

It lets a single `npm ci` at the repo root install dependencies for
`playwright-typescript`, `database-validation`, and `api-tests` in one
pass, with npm deduplicating shared packages (`@playwright/test`,
`typescript`) across all three rather than each workspace vendoring its
own copy. Without it, `pr-checks.yml`'s type-check job would need a
separate `npm ci` per directory, and `api-tests` importing
`database-validation`'s module (and `playwright-typescript`'s
`customerFactory`, for the API suite's test-data generation) wouldn't
resolve correctly without manually configured relative `node_modules`
symlinking.

**Q6. Why does `ai-agentic-testing/` have no dependency on either UI stack's source code, only on the standard Playwright JSON reporter format?**

Coupling it to one stack's internal data structures would mean every
workflow added to either stack risks breaking the analyzer, and the tool
couldn't be pointed at `api-tests/`'s reports either. Consuming the
standard `playwright test --reporter=json` output means it works against
any Playwright suite in this repo (or any other Playwright project)
with zero changes, which is also why it has almost no dependencies of
its own.

**Q7. What's the actual Docker build cost this project's CI pays on every run, and why is there no way around it?**

ParaBank's own Dockerfile doesn't publish a prebuilt image -- building
`parabank-qa:latest` runs a full Maven compile of ParaBank from source
every time (confirmed: this is the single slowest step in any workflow
here). `docker/parabank/Dockerfile` is this project's own addition (a
two-stage build: a Maven stage producing `target/parabank.war`, then a
Tomcat deploy stage), wrapping what ParaBank's own, incomplete Dockerfile
only half-implements. Docker layer caching helps on repeated local runs
(the `COPY source/pom.xml`/`COPY source/src` layers only re-run when the
vendored source actually changes) but a clean CI runner pays the full
build cost every time, which is accepted rather than hidden.

**Q8. Why does `setup-parabank`'s composite action use `docker compose up -d --build --wait` instead of a custom polling script like a `wait-for-parabank.sh`?**

The compose file already defines a real `HEALTHCHECK` (a `curl` against
the actual `index.htm` page, run from inside the container). Compose v2's
`--wait` flag blocks until that healthcheck reports healthy natively --
there's no reason to duplicate that logic in a separate bash script when
the mechanism already exists and was verified end-to-end (build, start,
report healthy) before being relied on in CI.

**Q9. How does this project avoid every workflow test colliding on ParaBank's shared, limited test-data surface (unlike the Bagisto ecommerce project's own documented shared-product race)?**

Each test registers its OWN fresh customer at the start
(`CustomerFactory.randomCustomer()` / `randomCustomer()`), which, via
ParaBank's real registration flow, gets its own unique customer ID and
account ID. There's no shared seed record any workflow depends on or
mutates, so `testng-regression.xml`'s `parallel="none"` here is a
consistency choice (uniform with the sibling ecommerce project's
established pattern) rather than a fix for a discovered race -- unlike
that project, no cross-test shared-state bug was found or needed fixing
in this one.

**Q10. What's the actual boundary between what Workflow 2's/Workflow 6's "simulated" layers test, and what the rest of the suite tests against the real application -- and why does that distinction matter architecturally?**

`SimulatedOtpService` and `SimulatedLockoutService` are pure, dependency-
free classes with zero network calls, kept in their own `security/`
module separate from the page objects that drive real ParaBank pages.
Every test using them explicitly comments the boundary (e.g., "by design,
no further real login attempt is made once the simulated gate reports
locked"). Architecturally, this keeps the one place where this project
knowingly tests its own mock, rather than the real app, clearly isolated
and auditable -- a reviewer can find every such boundary by searching for
`Simulated*`, rather than discovering it by surprise deep inside an
otherwise-real-app test.
