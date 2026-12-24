# Test Data Management

How this project generates, isolates, and avoids colliding on test data
against a real ParaBank instance with no built-in test-data reset
affordance beyond a full container rebuild.

---

**Q1. ParaBank has no API to create a customer, and no "reset test data" endpoint this project is willing to call. How does every test still get guaranteed-fresh data?**

Every test registers its own new customer via the real `register.htm`
flow at the start of the test (`CustomerFactory.randomCustomer()` /
`randomCustomer()`), which, through ParaBank's own real registration
logic, gets a genuinely unique customer ID and account ID assigned by the
database itself. Nothing is read from a shared fixture or seed file --
the "test data" for any given test IS that test's own fresh registration,
created fresh every run.

**Q2. Walk through the exact bug in the original test-data generator and how the real column constraint was discovered.**

Covered in depth in doc 4 (Q4) and doc 6 (Q5): the original username
generator (`qa_user_` + `Date.now()` + random digits) produced values
exceeding `CUSTOMER.USERNAME`'s real `VARCHAR(20)` limit, which silently
truncated server-side and caused DIFFERENT generated usernames to
collide on the same truncated prefix -- surfacing as a misleading
"already exists" error for usernames that had never actually been used.
The real column length was confirmed via a direct
`information_schema.columns` query, not guessed, and the fix shortened
the generated suffix well under that limit.

**Q3. Why does `CustomerFactory` generate a genuinely random SSN and phone number per customer, rather than reusing a fixed placeholder like `123-45-6789` for every test run?**

Partly discovered the hard way during manual live exploration: reusing a
single hardcoded SSN/phone across many manually-created test customers
produced a real, confirmed duplicate-SSN collision in the database
(`SELECT ssn, COUNT(*) FROM customer GROUP BY ssn HAVING COUNT(*) > 1`
found exactly one such pair). While ParaBank's registration flow doesn't
actually enforce SSN uniqueness as a hard constraint, generating
realistic, varied values per customer avoids this entire class of
confusion and keeps test data looking like what it's meant to model,
rather than accumulating obviously-fake repeated values across hundreds
of runs.

**Q4. Why does `randomCustomer()` hardcode `firstName: 'Banking'` while randomizing every other field?**

A deliberate, low-cost readability choice: every test-generated customer
is immediately recognizable as this project's own test data (in the
database, in screenshots, in CI logs) by its first name alone, without
needing to cross-reference a username pattern. Since first name has no
uniqueness constraint and isn't used as a lookup key anywhere, there's no
cost to keeping it a fixed, obviously-synthetic marker.

**Q5. This project chose to create a NEW account rather than reuse the first account's $515.50 opening balance across different workflow scenarios needing an existing funded account. Why?**

Each workflow that needs a second account (Workflow 2's transfer-between-
accounts, Workflow 3's "account remains usable" follow-up) calls
`OpenAccountPage.openNewAccount()` fresh within that same test, funded
FROM the first account via the real transfer-on-open mechanism ParaBank
itself requires (a new account needs an initial transfer from an
existing one, by ParaBank's own design). This keeps every test's data
dependency chain entirely self-contained and traceable within that one
test, rather than depending on some other test having already run and
left an account in a particular state.

**Q6. How does this project avoid ParaBank's seeded demo data (the `john`/`demo` account, `parasoft`/`parasoft`) interfering with test-generated data?**

It doesn't need active avoidance, because seeded demo customers and
test-generated customers never share an identity space that could
collide -- test usernames are always prefixed distinctly (`qa_`/`wf_`
patterns) and have no reason to match a seeded value. The seeded `john`/
`demo` account IS deliberately used in a few places (e.g., the REST API
suite's `login` test, and SOAP test assertions) specifically BECAUSE it's
a stable, known-to-exist account guaranteed present on every fresh
ParaBank image -- a reasonable case for relying on seed data: verifying a
well-known, externally-documented fixture exists and behaves as
expected, as opposed to depending on it for anything this project's OWN
tests need to mutate.

**Q7. What happens to all the test-generated customers accumulated across a long local testing session, and why doesn't that matter?**

They persist in the HSQLDB instance for as long as the ParaBank container
stays up (confirmed: a `docker compose stop`/`start` preserves the
container's filesystem, including the database files, since it's not a
`down`/recreate). This was observed directly during this project's own
development -- a `SELECT COUNT(*) FROM customer` after extensive manual
and automated testing showed dozens of accumulated test customers, none
of which caused any test to fail, because no test ever depends on being
the ONLY customer in the database or on a specific total row count --
only on its OWN freshly-created data.

**Q8. Why does this project's EMI/amortization test data (`loanCalculator.spec.ts`/`LoanCalculatorTest.java`) use fixed, hand-chosen principal/rate/tenure values rather than randomized ones?**

Because those tests verify a deterministic MATHEMATICAL function against
known-correct reference values (a published EMI figure for a specific
P/rate/tenure combination, and invariants like "the schedule sums to the
original principal") -- randomizing the inputs would make it harder to
verify against a hand-checkable reference answer, with no corresponding
benefit (there's no uniqueness constraint or collision risk to avoid in a
pure calculation, unlike a real registered customer).

**Q9. How does the API test suite's `registerFreshCustomer()` avoid needing its OWN separate test-data factory, given it lives in a different workspace from `playwright-typescript`?**

It imports `randomCustomer`/`Customer` directly from
`playwright-typescript/test-data/customerFactory` via a relative path --
the same generator, reused rather than duplicated, enabled by the root
`package.json`'s npm workspaces linking all three TypeScript projects
together. This means the VARCHAR(20) fix (doc 4, Q4) automatically
applies to API-suite-generated customers too, with no separate fix needed
in a second copy of the same logic.

**Q10. What test data does this project deliberately NEVER generate or touch, and why?**

Real SSNs, real payment credentials, or anything resembling a genuine
person's actual financial information -- every generated value is
synthetic by construction (randomly generated within a format ParaBank's
form accepts, never sourced from or resembling real data). This is a
direct, standing constraint carried from this project's original scope
(never use real financial credentials or real payment rails), applied
even to something as seemingly low-risk as a fake SSN format: the
generator produces values that are OBVIOUSLY synthetic test data on
inspection, not merely "not a real SSN I personally checked."
