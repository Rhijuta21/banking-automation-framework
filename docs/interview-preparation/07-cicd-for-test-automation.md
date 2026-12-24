# CI/CD for Test Automation

Grounded in `.github/workflows/` -- three workflows plus a shared
composite action, each validated with `actionlint` and locally dry-run
before being trusted in CI.

---

**Q1. Why does this project split CI into three separate workflows (`pr-checks.yml`, `e2e-tests.yml`, `nightly-regression.yml`) instead of one that does everything?**

Different feedback-speed requirements for different kinds of problems.
`pr-checks.yml` catches a typo or a type error in under a minute with no
Docker at all. `e2e-tests.yml` is the real functional gate -- all six
workflows, both stacks, plus the API suite, Chromium-only, on every
push/PR, which is slower (it has to build ParaBank from source) but still
reasonable for a PR to wait on. `nightly-regression.yml` pays the full
cost of cross-browser AND cross-Selenium-browser coverage once a day,
because most real regressions aren't browser-specific, so gating every
PR on that full matrix would be mostly wasted time for marginal extra
confidence.

**Q2. Describe exactly what `setup-parabank`'s composite action does, and why it's a composite action rather than repeated steps in each workflow file.**

One step: `docker compose -f docker/docker-compose.yml up -d --build
--wait --wait-timeout 300`. Three separate workflows all need ParaBank
running before their test steps -- duplicating that line (and, if it ever
needs more steps, duplicating future changes across three files) is
exactly what a composite action exists to avoid. Each workflow references
it as `uses: ./.github/actions/setup-parabank`, so a future change (say,
adding a seed-data step) happens once.

**Q3. Why does `setup-parabank` use `docker compose up -d --build --wait` instead of a custom bash polling script, and what was verified before trusting that flag combination?**

The compose file already defines a real `HEALTHCHECK` (confirmed: a curl
against `/parabank/index.htm` run from inside the container). Compose
v2's `--wait` flag blocks until that healthcheck reports healthy
natively, which is simpler and less error-prone than a hand-rolled retry
loop. Before relying on it in CI, this exact command was run locally
end-to-end -- confirmed it genuinely builds, starts, and reports
`Healthy` -- rather than assuming the flag existed/behaved as expected
from documentation alone.

**Q4. This project hit a real GitHub Actions bug in a SIBLING project (the Odoo ERP automation repo) where a workflow using `secrets.ANTHROPIC_API_KEY` inside an `if:` condition failed to register at all. What was the actual root cause, and how does this project's CI avoid it?**

The `secrets` context is not usable inside ANY `if:` conditional, job-
level or step-level -- only `env`/`github`/`inputs`/`job`/`matrix`/
`needs`/`runner`/`steps`/`strategy`/`vars` are permitted there. GitHub's
own UI reported only a vague "workflow file issue" with no useful detail;
`actionlint` (run locally) gave the exact, actionable error. This
project's `nightly-regression.yml` passes `ANTHROPIC_API_KEY` as a
step's own `env:` value (which IS permitted) and never branches on it via
`if:` at all -- the failure-analyzer step always runs, and gracefully
falls back to its offline heuristic when the key isn't set, sidestepping
the need for a conditional on a secret entirely.

**Q5. Why is EVERY workflow in this project validated with `actionlint` before being committed, rather than just letting GitHub's own UI catch problems after a push?**

Directly because of the incident in Q4: GitHub's own validation message
for that bug was vague enough to send troubleshooting in the wrong
direction initially (first guess: move the check from job-level to step-
level `if:`, which didn't fix it either, since the real constraint is
"not in `if:` at all"). `actionlint`'s message named the exact disallowed
context and where. Running it locally before every commit catches this
entire class of mistake before it reaches CI at all, turning a multi-
round debugging cycle into a one-command check.

**Q6. Why does `nightly-regression.yml` set `continue-on-error: true` on the Playwright test step itself, then explicitly fail the job afterward with a separate step checking `steps.tests.outcome`?**

Because the failure-analyzer step needs to run even when tests failed --
that's the whole point of the tool (triage failures, not just report a
red X). If the test step were allowed to fail the job immediately,
subsequent steps (the analyzer, the artifact upload) would be skipped by
default. `continue-on-error: true` lets the job keep going through the
analysis and upload steps regardless, and the final explicit `exit 1`
(gated on the recorded outcome) restores the correct overall pass/fail
signal for the job as a whole.

**Q7. Why does `e2e-tests.yml` run Playwright on Chromium only, while `nightly-regression.yml` runs a `strategy.matrix` across chromium/firefox/webkit AND a separate Selenium matrix across chrome/firefox?**

Cost versus value at different cadences (same reasoning as Q1, applied
concretely): every PR needs SOME signal fast, and Chromium alone catches
the overwhelming majority of real regressions. The full matrix -- six
total browser/stack combinations -- is reserved for the scheduled run
specifically because `fail-fast: false` on each matrix means one
browser's failure doesn't cancel the others mid-run, giving complete
cross-browser visibility once a day without slowing down every single
push.

**Q8. What artifacts does this project's CI upload, and why does `nightly-regression.yml` retain them for 30 days versus `e2e-tests.yml`'s 14?**

Playwright HTML reports, the AI failure-analysis markdown, and Selenium
screenshots + Surefire XML reports, all uploaded with `if: always()` so
they exist even when the run failed (the scenario they're most useful
for). The longer retention on the nightly run reflects that it's the
lower-frequency, higher-value signal -- a regression caught only by the
weekly/nightly cross-browser pass is worth being able to look back
further for, versus the PR-gate run's artifacts, which are mostly useful
for the PR that's still open right now.

**Q9. How does `pr-checks.yml` type-check BOTH `playwright-typescript` and `api-tests` -- which import from the shared `database-validation` module -- with a single `npm ci`?**

The root `package.json`'s `workspaces` array covers all three
directories, so one `npm ci` at the repo root installs and links all
three, including `database-validation` as a workspace package the other
two can import by its declared name. `npx tsc --noEmit -p
playwright-typescript/tsconfig.json` then type-checks that workspace
(and transitively, anything it imports, including
`database-validation/db.ts`) without a separate install step per
directory.

**Q10. Describe what was ACTUALLY verified locally, command-by-command, before trusting `pr-checks.yml` and `setup-parabank` in CI, rather than just writing the YAML and hoping.**

A fresh `npm install` at the repo root (simulating `npm ci`'s clean-
install behavior), then the literal `npx tsc --noEmit -p
playwright-typescript/tsconfig.json` and `-p api-tests/tsconfig.json`
commands from the workflow file, then the literal `mvn --batch-mode
--no-transfer-progress test-compile` command, and finally the real
`docker compose up -d --build --wait --wait-timeout 300` invocation
end-to-end (confirmed it built, started, and reported healthy). Every
command that appears in a workflow file was run locally first, exactly
as written, rather than assumed to work because it looked plausible.
