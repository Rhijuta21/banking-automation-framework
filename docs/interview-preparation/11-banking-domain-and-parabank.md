# Banking Domain Knowledge & ParaBank Internals

Grounded in the six workflows this project automated (1: Onboarding, 2:
Simulated-OTP Transfer, 3: Failed-Transaction Reversal, 4: Loan
Application, 5: Account Statement, 6: Account Security) and ParaBank's
actual source/behavior, confirmed live rather than assumed from its
documentation (which barely exists).

---

**Q1. Why was ParaBank selected as the target application for this project over alternatives, and what did the research process actually rule out?**

Apache-2.0 licensed, purpose-built by Parasoft specifically for QA tool
demonstration (unlike a production banking system, it's explicitly meant
to be automated against), and ships both a real REST and a real SOAP API
surface alongside its UI -- a genuinely richer API-testing story than a
REST-only alternative. Research considered and ruled out: Apache
Fineract/Mifos X (a real production-grade core-banking engine, but its
UI is a back-office/loan-officer paradigm, wrong shape for retail-
customer workflows), Bank of Anthos (solid license and provenance, but
Kubernetes-only official deployment, heavier infra than needed), and
smaller community projects (FinAegis, Danube Bank) flagged for thin
adoption/provenance risk relative to ParaBank's longer track record.

**Q2. ParaBank's own Dockerfile doesn't actually produce a runnable image on its own. What's missing, and what does this project's Dockerfile add?**

ParaBank's own `Dockerfile` only handles the DEPLOY half -- it expects a
prebuilt `target/parabank.war` to already exist (`COPY target/parabank.war
...`), which its own README says is produced by running `mvn clean
install` locally first. That's not reproducible in an automated/CI
context on its own. This project's `docker/parabank/Dockerfile` wraps a
Maven build stage (compiling ParaBank from its vendored source) in front
of the same Tomcat deploy stage ParaBank's own file defines, so the whole
thing builds from source in one `docker build` with no manual pre-step.

**Q3. Why does the build stage specifically run `mvn clean install` rather than `mvn clean package`, and what's the actual mechanism that breaks if you get this wrong?**

ParaBank's `pom.xml` binds a `maven-antrun-plugin` execution
("copy-parabank-war-for-deployment") to the `install` lifecycle PHASE
specifically, which renames the versioned artifact
(`target/parabank-6.0.0-SNAPSHOT.war`) to the plain `target/parabank.war`
the deploy stage's `COPY` instruction expects. `package` stops one phase
short of `install`, so the renamed file never gets created -- confirmed
directly: an initial `package`-based build produced a `COPY` failure with
"file not found," traced back to this exact plugin binding in the pom.

**Q4. What's ParaBank's actual approve/deny logic for loan applications (the "Available Funds" processor), and what boundary behavior was confirmed live rather than assumed from the admin panel's description?**

Configured in `admin.htm` as `loanProcessor=funds` with a 20% threshold,
but the EXACT formula isn't documented anywhere ParaBank ships. Concrete
cases confirmed live against a fresh $515.50-balance account:
amount=$100/downPayment=$100 → Approved; amount=$1,000/downPayment=$50 →
Approved (interesting: a modest down payment relative to a large loan
amount still passes); amount=$100,000/downPayment=$10 → Denied
("We cannot grant a loan in that amount with your available funds.").
This is consistent with the processor checking available ACCOUNT BALANCE
against a percentage of the loan amount, not primarily the down payment
itself -- inferred from these confirmed cases, not from any documented
formula.

**Q5. Why does ParaBank have no real OTP, account-lockout, or password-change feature at all, and how did this project handle the master-prompt requirement to test those specific scenarios?**

ParaBank is an older demo application built before two-factor auth became
standard practice for this kind of demo, and its scope was never
extended to include it -- confirmed by reading `login.jsp`'s plain
username/password form and testing repeated invalid logins directly (same
error every time, no escalating delay or block). `updateprofile.htm`
likewise has no password field in its rendered form at all. This project
built thin, explicitly-labeled test-side simulations
(`SimulatedOtpService`, `SimulatedLockoutService`) layered in FRONT of
real ParaBank calls for exactly the scenarios ParaBank can't exercise
natively, with every such test commented to make clear it's testing the
simulation's own design, not a real ParaBank feature.

**Q6. What's the real security POSITIVE this project found (and turned into a regression-guard test) in ParaBank's login error-handling, despite the application having no lockout mechanism at all?**

ParaBank returns the IDENTICAL error message ("The username and password
could not be verified.") whether the username doesn't exist at all or
the username is real but the password is wrong -- confirmed live with
both cases. This is a real, if likely accidental, defense against
username enumeration (an attacker can't distinguish "valid username,
wrong password" from "username doesn't exist" by the response alone).
Workflow 6 asserts on this exact message as a regression guard, so a
future change that leaked this distinction (e.g., a more "helpful" error
message) would be caught.

**Q7. Explain the actual quirk in `updateprofile.htm`'s own JavaScript that makes its "successful update" path work via the AJAX ERROR callback, not the success callback.**

ParaBank's own code comment admits it: the success callback is a
documented no-op ("Will always fail if the update succeeds because its
trying to parse the response as JSON"), because the raw update response
isn't valid JSON for jQuery's parser to accept as a success. The REAL
success path runs through the error callback, which checks
`if (data.status == 200) { showResult(true) }` -- treating a 200 that
failed to PARSE as JSON as the actual success signal, and only a
genuinely non-200 status as a real failure. Confirmed by reading the
rendered page's own inline script directly; the feature does work
correctly end-to-end, just through an unusual implementation path.

**Q8. What's the account-opening balance model, and why does a fresh account's $515.50 NOT appear as a queryable transaction row?**

Confirmed live via a direct date-range query on a brand-new account:
`[]` (empty array) -- the opening balance is set directly as the
account's initial value at creation time, not recorded as a Credit
transaction the way a real deposit or transfer is. Only subsequent real
transfers/deposits create rows in the `transaction` table. This matters
for Workflow 5: a naive test expecting to find SOME transaction on a
brand-new account (even just "the opening deposit") would be wrong --
the correct expectation, confirmed, is zero transaction rows until a real
transfer happens.

**Q9. Describe the confirmed, concrete difference between how ParaBank's UI-facing AJAX proxy and its real public REST API each handle a transfer to a non-existent account.**

The UI's own internal proxy (`services_proxy/bank/transfer`, what
`transfer.htm` itself calls) throws an UNHANDLED exception, surfacing as
a generic "An internal error has occurred and has been logged" page with
no specific detail -- confirmed via the rendered error page and the
container's own stack trace log (`EmptyResultDataAccessException`,
account lookup failing partway through the transfer logic). The real
public REST endpoint (`services/bank/transfer`), called directly,
returns a clean 400 with a specific message
("Could not find account number X and/or Y") -- genuinely better
error-handling than its own UI's internal call path for the identical bad
input.

**Q10. ParaBank allows a $999,999 transfer from a $515.50 account to succeed with no validation at all. Is this the kind of finding this project would normally file as a defect, and why or why not in this specific engagement?**

In a real client engagement, yes -- an overdraft-without-limit on a
demo banking app is exactly the kind of finding worth raising, even on a
known teaching/demo tool, since it's a genuine, reproducible gap a real
bank's system would never ship with. In THIS project specifically, per
the project's own standing process (bug filing requires explicit sign-off
before submission, and ParaBank's own issue tracker is a third party's,
not something this project reports into), it's documented here and in
code comments as a confirmed, real finding -- the artifact a defect
report would normally become, without actually filing one against an
upstream project this engagement has no standing relationship with.
