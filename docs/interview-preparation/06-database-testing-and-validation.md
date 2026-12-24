# Database Testing & Validation

Grounded in `database-validation/` and `selenium-java`'s `DbHelper.java`
-- direct HSQLDB access for ground-truth assertions the UI/API layers
can't make cheaply or at all.

---

**Q1. What's the actual mechanism `database-validation/db.ts` uses to query ParaBank's database, and why not a standard Node HSQLDB client?**

There isn't a commonly-used Node HSQLDB driver at all, and even if there
were, it would need to connect to the HSQLDB instance running INSIDE the
ParaBank container. Instead, this project compiles a tiny, dependency-
free Java CLI (`SqlRunner.java` -- uses only `java.sql.*`, so it compiles
with a plain `javac`, no classpath needed), copies the compiled `.class`
into the already-running container via `docker cp`, and runs it there via
`docker exec ... java -cp /tmp:<container's own hsqldb jar> SqlRunner
"<sql>"`. The driver jar it runs against is the exact one ParaBank's own
WAR already bundles (`WEB-INF/lib/hsqldb-2.7.4.jar`) -- confirmed present
via `docker exec ... find` before relying on it -- which avoids any
dependency on a host-machine Maven cache.

**Q2. Why is `SqlRunner.java` shared verbatim between the TypeScript and Java stacks instead of each maintaining its own query-runner implementation?**

Because it's a genuinely identical mechanism in both cases -- compile a
JDBC CLI, copy it into the container, invoke it via `docker exec`. Having
`database-validation/db.ts` and `selenium-java`'s `DbHelper.java` each
compile the SAME `.java` source file (one lazy-initialized via a cached
`Promise`, the other via a `synchronized` one-time `prepare()`) means a
future change to the query-runner mechanism happens in exactly one place,
not two implementations that could silently drift out of sync with each
other.

**Q3. Walk through the specific finding that `getAccountBalance`/`getTransactionCount` make possible in Workflow 3 that a UI-only check couldn't.**

The UI's Accounts Overview page only ever shows what the server chooses
to render from the database -- if a bug silently inserted a Debit
transaction row but some OTHER bug in the overview page's rendering
logic excluded it from the displayed total, a UI-only balance check could
pass while the underlying data was actually wrong. Querying
`SELECT balance FROM account` and `SELECT COUNT(*) FROM transaction WHERE
account_id = ...` directly rules that specific scenario out: it confirms
the actual stored state, not just what one rendering path happens to
display.

**Q4. This project discovered that ParaBank's log line "Created debit transaction with id = 19360" printed BEFORE the destination-account lookup that then failed -- and initially suspected a real duplicate-debit bug. How was that resolved, and what was the actual finding?**

The log-line ordering looked exactly like a classic missing-transaction-
boundary bug: debit committed, then a later step fails, with the debit
never rolled back. Rather than report that as a finding from log
inspection alone, the next step was a direct query:
`SELECT * FROM transaction WHERE id = 19360` returned ZERO rows, and the
source account's balance was unchanged from before the failed attempt.
The log message is written before the real INSERT+commit (likely logging
a pre-assigned sequence value), and the whole operation IS wrapped in a
proper transaction that rolled back cleanly on the later failure --
confirmed, not assumed, and importantly the OPPOSITE conclusion from what
the log ordering alone suggested.

**Q5. Why did this project discover ParaBank's `CUSTOMER.USERNAME` column is `VARCHAR(20)` via a direct schema query rather than from any documentation?**

Because there isn't any -- ParaBank ships no published schema reference.
After a username-truncation bug produced misleading "already exists"
errors for genuinely fresh usernames (doc 4, Q4), the real root cause
required querying `information_schema.columns` directly:
`SELECT column_name, data_type, character_maximum_length FROM
information_schema.columns WHERE table_name = 'CUSTOMER'` -- which is
also how the `SSN` (`VARCHAR(15)`), `PHONE_NUMBER` (`VARCHAR(20)`), and
other column limits used throughout the test-data factories were
confirmed, rather than guessed at a "probably fine" length.

**Q6. What does `getTransactionDescriptions()` verify in Workflow 5 that the UI's own "Find Transactions" page result table doesn't fully guarantee on its own?**

The UI-level test already confirms the rendered rows show the right
description/amount for a user-visible transaction search. The DB-level
check confirms the UNDERLYING data -- the actual `transaction` table rows
tied to an account ID -- independent of whatever date-range/search-
criteria logic the `findtrans.htm` AJAX endpoint applies to filter and
present them. This matters specifically because ParaBank's find-
transactions feature has multiple independent search modes (by ID, date,
date range, amount) that each hit a different REST endpoint -- the DB
check is one ground truth all of those UI paths should agree with.

**Q7. Why does `DbHelper.query()`'s `sanitize()` method only allow `[a-zA-Z0-9@._-]` in string values passed into SQL, rather than using parameterized queries?**

`SqlRunner` is a deliberately minimal CLI taking a single raw SQL string
as its argument -- there's no parameter-binding API to use, since the
whole point was zero-dependency, instant compilation. Given these queries
only ever run against disposable, test-generated data (usernames this
project's own factories generated, never real user input), a restrictive
allowlist-based sanitizer is a pragmatic, sufficient guard against
malformed SQL from an unexpected character, not a defense against
adversarial input a production system would need to take far more
seriously.

**Q8. What's the actual risk this project explicitly flagged in deciding where this DB validation layer connects, and how was it addressed?**

Running test SQL against a live production-like database would be a real
risk in a different context; here, it's explicitly scoped to the
ephemeral, test-only HSQLDB instance that resets with the container
(confirmed: ParaBank stores HSQLDB data inside the container's own
filesystem). The container name itself (`banking-qa-parabank`) is
parameterized via `PARABANK_CONTAINER`/`-Dparabank.container` rather than
hardcoded, so pointing this layer at the wrong environment would require
an explicit, visible override rather than an accidental default.

**Q9. Why does `getAccountBalance` return a raw `number`/`double` rather than a formatted currency string, when every UI-facing page object returns balance as a string like `"$515.50"`?**

Because the two layers answer different questions. The UI-facing
`getBalanceText()` methods exist specifically to compare against what a
REAL USER would see rendered on screen (string-for-string), which is the
right level for a UI assertion. The DB layer answers "what is the actual
stored numeric value," which should be compared numerically (exact
equality against a known expected balance, or arithmetic like "did this
decrease by exactly the transferred amount") -- mixing the two
representations would force every DB-level assertion to first parse a
currency string back into a number, discarding precision it never needed
to lose.

**Q10. This project's DB validation layer was added in a later phase (after Workflows 1-6 already existed) rather than built in from the start. What would have been different if the API/DB layers had been designed first?**

Workflow 3's UI-only version already asserted "balance unchanged" via the
Accounts Overview page before the DB layer existed; adding the DB-backed
check afterward was additive, not a rewrite, specifically because the
page objects already returned plain comparable values rather than raw
`WebElement`/`Locator` objects (doc 4, Q1) -- the DB assertions slot in
right next to the existing UI assertions in the same test. Designing the
DB layer first wouldn't have changed much here, but it's a reasonable
general principle: a test suite built around plain, comparable return
values composes more easily with a ground-truth layer added later than
one that exposes framework-internal objects from its page objects.
