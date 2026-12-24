# Debugging & Flaky Test Troubleshooting

A catalog of the REAL bugs found while building this project, how each
was actually diagnosed (not just "it was flaky, added a retry"), and what
distinguishes a genuine timing race from a misleading symptom that looks
like one.

---

**Q1. Describe the single most misleading bug this project debugged, where the symptom pointed almost entirely in the wrong direction.**

The username-truncation bug (doc 4, Q4; doc 6, Q5): the symptom was "This
username already exists" for usernames that had never been used before,
on completely fresh registrations. The natural first hypothesis --
"maybe there's a session/cookie contamination issue causing stale state"
-- was tested directly (clearing cookies, using a brand-new browser
context) and STILL reproduced, which initially looked like it ruled out
the real cause rather than pointing toward it. The actual mechanism
(silent server-side truncation to a 20-character column, causing
DIFFERENT long usernames to collide on their shared truncated prefix) was
only found by querying the database schema directly rather than
continuing to guess at session-related explanations.

**Q2. Walk through the exact debugging sequence that distinguished "is this a real duplicate-debit bug" from "is this just misleading log ordering" for the Workflow 3 transaction-reversal investigation.**

ParaBank's own log showed "Created debit transaction with id = 19360"
printed BEFORE a later step that then failed -- textbook evidence of a
missing transaction boundary, on first read. Rather than report that as
a finding, the actual verification was a direct query: `SELECT * FROM
transaction WHERE id = 19360` (zero rows) and a balance check on the
source account (unchanged). Both confirmed the debit was never actually
committed -- the log line is written before the real INSERT, and the
whole operation correctly rolled back. The lesson: a log line's ORDER
relative to an error is suggestive, not proof, of what the database
actually ended up containing.

**Q3. This project found the SAME class of bug (a one-shot `isVisible()`/`isDisplayed()` check racing an async DOM update) in THREE separate places. What's the actual diagnostic signature that identifies this specific bug class versus other causes of flakiness?**

The signature: the test fails with the assertion reading `false`/absent,
but the FAILURE SCREENSHOT OR PAGE SNAPSHOT at the moment of failure
shows the expected content already correctly rendered. That's the
specific tell that distinguishes "checked too early" (a timing race, fix:
wait properly) from "the expected content genuinely never appeared" (a
real bug or a wrong locator, fix: something else entirely). Every one of
this project's three instances (`RegistrationPage`, `TransferPage`,
`LoginPage`) was confirmed via exactly this method before applying the
same class of fix.

**Q4. Why does a test that "failed once and passed on retry" get its own category in this project's AI failure-triage tool, rather than being silently accepted as a normal pass?**

Because it's genuinely useful signal a green CI summary hides: the test
DID fail, just within the retry budget, which is exactly how flakiness
goes unnoticed until it compounds into something harder to diagnose
later. The analyzer's heuristic specifically flags
`erroredThenPassed` cases with a note that the error text shown is from
the FIRST failing attempt, and recommends treating it as a real test bug
(usually a missing explicit wait) rather than trusting retry to have
"fixed" anything.

**Q5. What's the actual difference between this project's response to "transferring $999,999 from a $515.50 account succeeds" (a real app gap) versus "a transfer to a non-existent account causes a 500" (also a real app gap)? Why does only one of these become a test?**

Both are genuine, confirmed ParaBank behaviors, but they have different
test value. The first (no insufficient-funds check at all) has no
CONTRASTING correct behavior to assert against -- there's no failure path
to exercise, so a test here could only assert "it succeeds," which
doesn't exercise anything interesting about reversal/integrity. The
second DOES have a verifiable, specific, reproducible outcome (a clean
400 from REST, an unhandled 500 from the UI proxy, and critically, no
partial debit either way) -- which is exactly the kind of finding worth
locking in as a regression guard. Not every discovered gap is equally
test-worthy; the second one earned a test because it has a concrete,
checkable invariant behind it.

**Q6. Describe a moment this project had to verify something was NOT a bug before treating a surprising result as a finding.**

The debit-transaction-log-ordering investigation (Q2) is the clearest
example: the initial read of the evidence (log-line ordering) pointed
toward "this looks like a duplicate-debit bug," and the discipline was to
verify against the actual database state BEFORE reporting that
conclusion, rather than trusting the plausible-looking evidence. The
actual finding reversed the initial hypothesis entirely -- a good example
of why "looks like a bug" needs direct confirmation before being written
down as one.

**Q7. This project's Docker Desktop crashed mid-session, taking the ParaBank container down, which then caused a batch of test failures that had nothing to do with the tests themselves. How was that distinguished from a real regression?**

The failure mode was unambiguous once inspected directly:
`net::ERR_CONNECTION_REFUSED` at the ParaBank URL, not a test assertion
mismatch -- exactly the "Environment / connectivity" category this
project's own AI failure-triage tool exists to classify automatically.
Confirmed via `docker ps -a` showing the container in an `Exited` state
and `docker inspect` on Docker Desktop's own service showing it stopped,
rather than guessing. The fix was restarting Docker Desktop and bringing
ParaBank back up via `docker compose up -d`, not touching any test code
at all.

**Q8. Why did an orphaned Playwright-launched Chrome process (left running after a background task was "stopped") cause genuinely confusing test interference, and how was that diagnosed?**

A killed background shell command doesn't always cascade-kill its
grandchild processes on Windows -- the parent PowerShell process died,
but the `npx playwright test` → `node` → Chromium process tree it had
spawned kept running independently, continuing to hit the real ParaBank
container concurrently with a freshly-started, intentional test run.
Diagnosed via `Get-CimInstance Win32_Process` filtered by command line
for `playwright`/`ms-playwright`, which showed a Chrome process tree with
a start timestamp matching the supposedly-killed task, not the new one.
The fix was explicitly terminating those specific orphaned processes
before re-running, not just trusting that "stopping" a background task
actually stopped everything it had spawned.

**Q9. What's this project's standing rule about when a surprising test result gets reported as a finding versus silently "fixed" by adjusting the test's expectation?**

Only after direct, independent confirmation against the real application
-- a database query, a raw HTTP call bypassing the UI entirely, or a
manual reproduction -- does a surprising result get treated as "this is
real ParaBank behavior" and documented as such (in code comments and
later in this knowledge base) rather than assumed to be a test bug and
quietly patched over. Every "confirmed live" claim in this project's
comments reflects an actual verification step that happened, not an
assumption dressed up as a fact.

**Q10. If you were handed this project's test suite cold and one test started failing, what would be your first three diagnostic steps, in order, based on the patterns this project's own debugging history establishes?**

First, check whether it's an environment problem, not a test problem --
is the ParaBank container actually running and healthy (`docker ps`,
`docker compose ps`)? Second, if the container's fine, look at the
failure screenshot/page-snapshot at the moment of failure: does it show
the expected content already rendered (a timing race -- check for a
missing `waitFor`) or genuinely absent/wrong content (a real locator or
application change)? Third, if the data looks wrong rather than the UI,
go straight to the database with `DbHelper`/`database-validation` to get
ground truth before trusting either the UI's rendering OR the test's own
assumption about what should be there.
