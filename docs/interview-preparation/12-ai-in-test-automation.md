# AI in Test Automation

Grounded in `ai-agentic-testing/` -- a standalone, Playwright-JSON-report
failure-triage tool, and the broader question of where AI genuinely helps
versus where it was deliberately kept out of this project.

---

**Q1. What does this project's AI tool actually do, in one sentence, and what does it explicitly NOT do?**

It reads a Playwright JSON test report and writes a markdown root-cause
analysis (category, plain-language explanation, suggested fix) for every
failed or flaky-but-passed test. It does NOT modify any test file, does
NOT retry or re-run anything itself, and does NOT make a pass/fail
decision -- it produces a report a human reviewer still has to act on.

**Q2. Why does the tool work both with AND without `ANTHROPIC_API_KEY` set, and why does that matter specifically for a QA framework rather than being an arbitrary nice-to-have?**

Without the key, a rule-based heuristic classifies failures from the
error text alone (pattern-matching for timeout language, assertion
mismatches, connection errors) -- no network call, no secret required.
This matters because a CI job without the key configured, or a reviewer
cloning the repo without one, should still get a usable (if less
detailed) report rather than the tool silently doing nothing or erroring
out. A QA tool that stops being useful the moment a paid API key isn't
present isn't a tool a team can actually depend on.

**Q3. Why does the tool consume the STANDARD Playwright JSON reporter format rather than a custom log format this project could have designed to be easier to parse?**

Because it then works against ANY Playwright suite in this repo
(`playwright-typescript`, `api-tests`) with zero changes to those suites,
and against any other Playwright project entirely. Designing a custom
format would mean every test suite needs to emit it specifically for this
tool, coupling the tool to this project's own internals in a way that
defeats the point of it being a standalone, reusable utility.

**Q4. Describe the actual heuristic classification logic -- what specific error-text patterns map to which category, and why those four categories specifically?**

Four categories, each matched by a distinct regex against the error/stack
text: "Locator / timing" (timeout/waiting-for-selector language),
"Assertion / data mismatch" (`expect(...).toBe/toEqual` or an
Expected/Received pair), "Environment / connectivity"
(`ECONNREFUSED`/`net::ERR`/`socket hang up`/DNS failures), and a fifth,
separate "Flaky (passed on retry)" category checked FIRST, before the
others, since a test that eventually passed needs different handling
(the shown error is from its first attempt, not its last). These four
categories map directly to the real failure types this project's own
development actually produced -- not a theoretical taxonomy, but ones a
builder debugging this exact project would recognize on sight.

**Q5. When the LLM path IS used (API key present), what specific instruction does the prompt give Claude, and why constrain the response format so tightly (three fixed-label sections)?**

The prompt asks for exactly three labeled sections -- `CATEGORY:`,
`EXPLANATION:`, `SUGGESTED_FIX:` -- each on its own line, no markdown
headers. Constraining the format this tightly means the tool can reliably
parse the response with a simple regex regardless of how verbose or
creatively-formatted the model's natural response style might otherwise
be, keeping the markdown report's structure consistent whether a given
failure was analyzed by the heuristic or the LLM.

**Q6. What happens if the LLM call itself fails (network error, rate limit, malformed response) when `ANTHROPIC_API_KEY` IS set?**

It catches the failure and falls back to the offline heuristic for that
specific failure, logging the error to stderr rather than crashing the
whole analysis run or silently producing an empty/broken report entry.
This means a transient API issue degrades the QUALITY of one failure's
explanation, not the tool's ability to produce a complete report across
all failures in that run.

**Q7. Why is this tool wired into `nightly-regression.yml` as a non-blocking step (`continue-on-error: true`) that runs with `if: always()`, rather than as a gate that fails the job if the analysis itself fails?**

Because the analyzer's job is to help a human understand failures that
ALREADY happened -- it should never be the reason a CI run reports a
DIFFERENT outcome than the tests themselves produced. `if: always()`
ensures it runs even when the test step failed (exactly when it's most
useful); `continue-on-error: true` on the analysis step itself means a
bug in the analyzer (or a transient API issue with no heuristic fallback
somehow failing too) doesn't mask or override the real pass/fail signal
from the actual test run.

**Q8. This project deliberately did NOT build a "self-healing" test runner that automatically patches broken locators or auto-retries past failures. What's the actual reasoning behind that boundary?**

Stated directly in the tool's own README: whether to act on a suggested
fix is always a reviewer's call, which matters most for the "Assertion /
data mismatch" category specifically -- sometimes the TEST is wrong
(stale expected value), sometimes the APPLICATION regressed, and only a
human (or a much more invasive agent with write access to the
application's own source, which this tool deliberately isn't) can
reliably tell which. Auto-"fixing" an assertion mismatch risks silently
masking a real regression as often as it correctly adapts to an
intentional change.

**Q9. Where else in this project's actual development process (not the shipped tool) was an AI agent used, and what's the key distinction between that use and what the shipped `ai-agentic-testing` tool does?**

Live browser automation (via an MCP Playwright tool) was used extensively
DURING development to verify real ParaBank behavior before writing
assertions against it -- registering test customers, inspecting rendered
HTML, confirming error messages and status codes live rather than
guessing. That's a development-time research activity, fundamentally
different from the SHIPPED `ai-agentic-testing` module, which is a
standalone, deterministic-input (a JSON report), narrowly-scoped
(failure triage only) tool meant to run unattended in CI -- the
distinction between "AI helped build this" and "AI is a runtime component
of this."

**Q10. If a hiring manager asked "why should I trust that this AI-assisted project doesn't have fabricated or hallucinated test results," what's the concrete, verifiable answer this project's own history provides?**

Every specific claim in this project's code comments and documentation
("confirmed live," "confirmed via direct HSQLDB inspection," "confirmed
via the WADL") corresponds to an actual verification step taken during
development -- a real HTTP call, a real database query, a real file read
-- not an assumption dressed up as a fact. The project's own debugging
history (doc 10) includes multiple instances of a plausible-looking
hypothesis being directly disproven by verification before being
reported as a finding (the duplicate-debit investigation in doc 6, Q4 is
the clearest example) -- a concrete demonstration of verify-before-report
discipline, not just a claim of it.
