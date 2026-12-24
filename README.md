# Banking Automation Framework

[![PR Checks](https://github.com/Rhijuta21/banking-automation-framework/actions/workflows/pr-checks.yml/badge.svg)](https://github.com/Rhijuta21/banking-automation-framework/actions/workflows/pr-checks.yml)
[![E2E Tests](https://github.com/Rhijuta21/banking-automation-framework/actions/workflows/e2e-tests.yml/badge.svg)](https://github.com/Rhijuta21/banking-automation-framework/actions/workflows/e2e-tests.yml)
[![Nightly Regression](https://github.com/Rhijuta21/banking-automation-framework/actions/workflows/nightly-regression.yml/badge.svg)](https://github.com/Rhijuta21/banking-automation-framework/actions/workflows/nightly-regression.yml)
![Java](https://img.shields.io/badge/Java-17-orange)
![Selenium](https://img.shields.io/badge/Selenium-4-43B02A)
![Playwright](https://img.shields.io/badge/Playwright-1.49-2EAD33)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6)
![ParaBank](https://img.shields.io/badge/Target-ParaBank-004C97)
![License](https://img.shields.io/badge/License-MIT-blue)

A dual-stack (Selenium Java + Playwright TypeScript) QA automation
framework built against **ParaBank**, a real, self-hosted, open-source
banking demo application built by Parasoft -- not a toy mock. It covers
six full banking workflows end-to-end, a dedicated REST+SOAP API test
suite, a shared database-validation layer, CI/CD, and a small
AI-assisted failure-triage tool.

Every design decision and every bug in here is real -- found by reading
ParaBank's own source, reproducing failures live against a running
container, and fixing root causes, not by guessing. The full story of
each one is in [`docs/interview-preparation/`](docs/interview-preparation/).

## Why ParaBank

Apache-2.0 licensed, purpose-built by Parasoft specifically for QA tool
demonstration, and ships a genuinely richer API-testing story than most
demo targets -- a real REST API AND a real SOAP service exposed over the
SAME underlying banking logic, confirmed operation-for-operation
identical between the two protocols. ParaBank's own Dockerfile doesn't
actually produce a runnable image on its own (it expects a prebuilt WAR),
so part of this project's own work was fixing that build pipeline --
`docker/parabank/Dockerfile` wraps a proper Maven build stage in front of
ParaBank's existing Tomcat deploy stage.

## The six workflows

| # | Workflow | What it proves |
|---|----------|-----------------|
| 1 | Onboarding | A customer can register and is auto-logged in with a real $515.50 CHECKING account |
| 2 | Simulated-OTP Fund Transfer | A real transfer is gated by a test-side-simulated OTP step (ParaBank has no real 2FA) |
| 3 | Failed-Transaction Reversal | A transfer to a non-existent account fails without debiting the source account, confirmed via direct DB inspection |
| 4 | Loan Application | ParaBank's real approve/deny decision, plus an independently-built, independently-tested EMI/amortization module |
| 5 | Account Statement | Real debit/credit rows from an actual transfer are correctly surfaced by date-range search |
| 6 | Account Security | A real profile update, a real "no username enumeration" security positive, and a test-side-simulated lockout gate |

Each workflow is implemented **twice**, independently, in both stacks --
not to double the code for its own sake, but because building the same
assertion in two different tools against the same live application
repeatedly caught bugs in one stack's assumptions the other stack's
different approach didn't share (see
[doc 03](docs/interview-preparation/03-test-framework-architecture.md)).

Workflows 2 and 6 include test-side **simulated** security layers
(OTP, account lockout) precisely because ParaBank has no real OTP/2FA or
lockout mechanism at all -- confirmed live, not assumed. Every such
boundary is explicitly commented in the code and explained in
[doc 11](docs/interview-preparation/11-banking-domain-and-parabank.md),
never represented as something ParaBank itself does.

## Architecture

```mermaid
flowchart TB
    subgraph Target["Target Application (Docker, built from source)"]
        ParaBank["ParaBank web app + REST/SOAP services"]
        HSQLDB[("Embedded HSQLDB")]
        ParaBank --- HSQLDB
    end

    subgraph Stacks["Two independent test stacks"]
        Selenium["selenium-java\nSelenium 4 + TestNG"]
        Playwright["playwright-typescript\nPlaywright + fixtures"]
    end

    API["api-tests\nREST + SOAP, no browser"]
    DB["database-validation\nground-truth DB assertions"]
    AI["ai-agentic-testing\nfailure triage"]

    Selenium --> ParaBank
    Playwright --> ParaBank
    API --> ParaBank
    Selenium --> DB
    Playwright --> DB
    DB -. docker exec java SqlRunner .-> HSQLDB

    CI["GitHub Actions\npr-checks / e2e-tests / nightly-regression"]
    CI --> Selenium
    CI --> Playwright
    CI --> API
    CI --> AI
```

## Tech stack

| Layer | Tooling |
|---|---|
| Selenium stack | Java 17, Selenium 4, TestNG, Maven, Allure, Log4j2, WebDriverManager |
| Playwright stack | TypeScript, Playwright Test, `APIRequestContext`, Allure |
| Target application | [ParaBank](https://github.com/parasoft/parabank) (Java/Spring, Apache-2.0), embedded HSQLDB |
| Database validation | Shared ground-truth layer (`database-validation/`), a single `SqlRunner.java` source reused by both stacks |
| API testing | Dedicated `api-tests/` suite against ParaBank's real public REST + SOAP surfaces |
| AI agentic testing | `ai-agentic-testing/` -- Playwright JSON report → root-cause markdown, LLM-optional |
| CI/CD | GitHub Actions -- fast PR gate, full E2E gate, scheduled cross-browser regression |

## Repository layout

```
docker/                     docker-compose.yml, this project's own ParaBank build (Dockerfile ParaBank itself lacks)
selenium-java/               Selenium 4 + TestNG stack, Workflows 1-6
playwright-typescript/       Playwright stack, Workflows 1-6
api-tests/                   Dedicated REST + SOAP test suite (no browser)
database-validation/         Shared ground-truth DB assertions (SqlRunner.java + db.ts), imported by both TS projects
ai-agentic-testing/           AI-assisted Playwright failure triage
.github/workflows/           CI/CD pipelines
docs/interview-preparation/   13 docs, 128 Q&A -- the real decisions and bugs behind this project
```

## Getting started

Requires Docker Desktop, Node.js 22+, and JDK 17+.

```bash
# 1. Build and start ParaBank (builds ParaBank from source -- the slowest step, by design)
docker compose -f docker/docker-compose.yml up -d --build --wait

# 2. Install JS dependencies (workspaces: playwright-typescript, api-tests, database-validation)
npm ci

# 3. Run the Playwright workflow suite (chromium)
cd playwright-typescript && npx playwright test --project=chromium

# 4. Run the API suite (REST + SOAP)
cd ../api-tests && npx playwright test

# 5. Run the Selenium Java workflow suite
cd ../selenium-java && mvn test
```

ParaBank: http://localhost:8081/parabank

## CI/CD

Three workflows, each answering a different question at a different cost
(full reasoning in [doc 07](docs/interview-preparation/07-cicd-for-test-automation.md)):

- **`pr-checks.yml`** -- TypeScript type-check + Maven compile, no Docker, under a minute, on every push/PR.
- **`e2e-tests.yml`** -- all six workflows in both stacks, plus the REST+SOAP API suite, chromium-only, on every push/PR.
- **`nightly-regression.yml`** -- the full Playwright Chromium/Firefox/WebKit matrix and both Selenium browsers, scheduled daily, plus AI-assisted failure triage over anything that failed.

## Interview preparation

[`docs/interview-preparation/`](docs/interview-preparation/) -- 13 docs,
128 question-and-answer pairs, every answer grounded in something this
project actually built or debugged (a real Docker build fix, a silent
VARCHAR(20) username-truncation bug, a confirmed divergence between
ParaBank's REST API and its own UI's error handling, three separate
instances of the same cross-browser timing race and their fixes), not
generic interview boilerplate.

## Copyright and attribution

This repository contains only this project's own test-automation code.
ParaBank itself (Apache-2.0, © Parasoft) runs as an external container
dependency, built from its own upstream source
([github.com/parasoft/parabank](https://github.com/parasoft/parabank))
and never vendored into this repo.

## License

MIT -- see [LICENSE](LICENSE).
