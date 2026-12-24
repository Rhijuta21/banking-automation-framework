# Project Walkthrough & Behavioral Questions

How to talk about this project in an interview -- a project summary,
then STAR-structured answers to common behavioral prompts, each grounded
in something that actually happened while building it.

---

## 30-second project summary

"I built a dual-stack (Selenium Java + Playwright TypeScript) automation
framework against ParaBank, a real, self-hosted open-source banking demo
application built by Parasoft specifically for QA tooling -- not a toy
mock. It covers six full banking workflows end-to-end: onboarding,
fund transfer with a simulated OTP gate, failed-transaction reversal,
loan application with an independently-built EMI/amortization module,
account statement/activity, and account security. Beyond the UI layer,
there's a dedicated REST+SOAP API test suite, a shared database-
validation layer for ground-truth assertions the UI can't make, a CI/CD
pipeline with a fast PR gate and a scheduled cross-browser regression
run, and a small AI-assisted failure-triage tool. ParaBank's own
Dockerfile doesn't actually produce a runnable image on its own, so part
of the work was fixing that build pipeline before any tests could even
run. Most of what made it interesting wasn't writing the happy-path
tests -- it was the real, confirmed bugs and gotchas in how ParaBank
actually behaves (a transfer-validation divergence between its REST API
and its own UI, a silent 20-character username truncation, three separate
instances of the same timing-race bug across both stacks), found by
testing it directly, not by guessing."

---

**Q1. "Tell me about a time you found a bug that wasn't where you expected it."**

**Situation:** A freshly-generated, never-before-used username was
rejected during registration with "This username already exists." --
reproducible, not a one-off, and happening even in a brand-new browser
context with zero prior cookies.
**Task:** Determine the real cause of an error message that was
logically impossible given the actual input.
**Action:** Rather than assume the error message was simply wrong or
retry with a "more random" generator and hope it went away, I queried
the database directly (`information_schema.columns`) rather than
continuing to guess at session or timing explanations. That revealed
`CUSTOMER.USERNAME` is `VARCHAR(20)` -- the generator's output exceeded
that silently, and ParaBank's uniqueness check was comparing TRUNCATED
values, not the full strings the test thought it was using.
**Result:** Fixed the generator to stay well under the real limit, and
documented the finding directly in both stacks' factory code so a future
engineer wouldn't reintroduce a longer suffix without understanding why
it matters.

**Q2. "Describe a situation where you had to decide between a quick fix and a more thorough one."**

**Situation:** ParaBank's log showed a debit transaction being "created"
immediately before a later step failed -- textbook evidence, on its face,
of a missing-transaction-boundary bug that would duplicate a debit on a
failed transfer.
**Task:** Decide whether to report this as a confirmed defect based on
the log evidence, or dig further.
**Action:** The quick path would have been reporting the log-ordering
observation as a finding. Instead, I queried the actual transaction table
and the account balance directly before concluding anything, which
reversed the initial read entirely: no row existed for that transaction
ID, and the balance was unchanged -- the whole operation had rolled back
correctly, and the log line is simply written before the real commit.
**Result:** An accurate finding (ParaBank's error HANDLING is poor --
an unhandled exception instead of a clean message -- but its data
INTEGRITY is fine) instead of a wrong one, which would have sent whoever
read it chasing a bug that didn't exist.

**Q3. "Tell me about a time you had to learn a new system quickly to get your work done."**

**Situation:** ParaBank ships with almost no documentation of its actual
behavior -- no schema reference, no API usage guide beyond an
auto-generated WADL/WSDL, and several features (loan approval logic,
account-opening balance semantics) with no written specification at all.
**Task:** Build correct, meaningful tests against rules I had no
documentation for.
**Action:** Treated the live, running application (and, where needed,
its bundled source and database schema) as the actual specification --
directly querying the database for real column constraints, calling the
REST and SOAP APIs directly to observe real responses before writing any
assertion, and reading ParaBank's own JavaScript inline in rendered pages
to understand exactly which AJAX endpoint a UI action actually called.
**Result:** Tests and documentation (this knowledge base included) built
entirely on confirmed, reproducible behavior -- with every non-obvious
claim traceable back to a specific verification step, not an assumption.

**Q4. "Describe a time you improved a process or tool beyond what was strictly asked."**

**Situation:** Building against ParaBank required its own container image,
but ParaBank's own published Dockerfile doesn't actually build a runnable
image by itself -- it expects a prebuilt WAR file that its README says to
produce manually.
**Task:** Get a genuinely reproducible, from-source build working in
Docker, not just "works on my machine after I ran Maven manually once."
**Action:** Rather than work around the gap with a manual pre-build step
documented in a README (which would silently break the moment anyone,
including CI, forgot to run it first), I wrote a proper multi-stage
Dockerfile wrapping a Maven build stage in front of ParaBank's existing
deploy stage, diagnosing the exact Maven lifecycle-phase binding
(`install`, not `package`) that made the renamed artifact appear where
the deploy stage expected it.
**Result:** A single `docker build`/`docker compose up --build` command
reproducibly builds ParaBank from source with no manual step, which then
became the foundation every other part of this project depended on being
reliable.

**Q5. "Tell me about a time you had to balance thoroughness against time constraints."**

**Situation:** The project scope called for testing OTP-gated transfers,
account lockout, and loan EMI/amortization -- none of which exist as real
ParaBank features.
**Task:** Decide how to honor the scope's intent without either skipping
it or silently fabricating claims about ParaBank having features it
doesn't.
**Action:** Rather than quietly build a fake UI element to make it LOOK
like ParaBank had these features, or skip the requirement entirely, I
raised the gap explicitly, proposed a scoped design (thin, clearly-
labeled test-side simulations layered in front of real ParaBank calls,
with an independent EMI module tested on its own mathematical merits),
and got explicit sign-off on that scope decision before writing any of
it.
**Result:** Coverage that honors the original intent (demonstrating test
design for these scenario types) without ever misrepresenting what's real
ParaBank behavior versus what this project added on top -- every such
boundary is commented directly in the code, not left for a reader to
discover by surprise.

**Q6. "Describe a disagreement you had with a requirement or a design decision, and how you handled it."**

**Situation:** Early research suggested ParaBank's own Dockerfile might
not support a clean Docker-based deployment at all (conflicting signals
from a subagent's research report versus a direct documentation fetch).
**Task:** Resolve the discrepancy before committing to ParaBank as the
project's foundation.
**Action:** Rather than pick whichever source was more convenient to
believe, I verified directly against the actual repository (listing its
real file tree, confirming a Dockerfile genuinely exists) and then went
further once I started actually using it -- building it myself end-to-
end and finding the REAL gap (an incomplete deploy-only Dockerfile, not
a missing one), which was a more precise and more useful finding than
either prior, conflicting secondhand claim.
**Result:** An accurate understanding of the actual Docker situation,
arrived at through direct verification rather than trusting either
convenient source, which then directly shaped how the Dockerfile fix was
built.

**Q7. "Tell me about a time you had to be confident a test failure was NOT a bug in the application."**

**Situation:** A Workflow 6 login-error test intermittently failed in
Firefox and WebKit, reading the login error as absent even though the
test was simply checking for the literal error text ParaBank always
returns for bad credentials.
**Task:** Determine, with confidence, whether ParaBank's error-rendering
was genuinely inconsistent across browsers or whether the test itself was
checking too early.
**Action:** Inspected the exact page snapshot captured at the moment of
each failure -- which showed the real "Error!" heading and the correct
error paragraph ALREADY rendered in the DOM, just a beat after the
assertion had already run and failed. This ruled out any actual
application inconsistency and pointed directly at a one-shot visibility
check racing the page's full-POST navigation.
**Result:** Confidently ruled out a ParaBank bug with direct evidence,
then fixed the real test-timing issue (waiting for the error element
rather than checking once) -- the same class of fix already applied
twice elsewhere in this project, recognized faster the third time because
the diagnostic signature (checked-too-early vs. genuinely-wrong) was
already a known pattern.

**Q8. "What would you do differently if you were starting this project over?"**

Generalize the "wait for one of several possible outcomes" pattern
(`Promise.race` on two selectors, or `ExpectedConditions.or(...)` in
Java) into a shared base-page helper the FIRST time it was needed
(Workflow 1's registration-success check), rather than re-discovering and
re-fixing the identical bug class independently in Workflows 3 and 6
later. Each individual fix was correct and well-understood when made,
but a reusable helper built after the first occurrence would have
prevented the second and third from ever shipping as bugs in the first
place -- a concrete, specific example of the cost of fixing the
immediate problem fastest versus stopping to generalize a pattern that
had already proven itself to recur.
