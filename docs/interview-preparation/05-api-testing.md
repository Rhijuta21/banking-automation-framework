# API Testing

Grounded in `api-tests/` -- a dedicated REST + SOAP suite against
ParaBank's real public `services/bank/*` and `services/ParaBank` surfaces,
distinct from the session-bound AJAX proxy the UI itself calls.

---

**Q1. ParaBank exposes the same banking operations through THREE different surfaces: the UI's own AJAX calls, a public REST API, and a SOAP service. Why does this project test the REST/SOAP layer separately rather than relying on UI coverage alone?**

Because they are, in at least one confirmed case, genuinely different
code paths with different behavior: a transfer to a non-existent
destination account returns a clean 400 with a specific message from the
real public REST endpoint, but throws an unhandled 500 from the UI's own
internal AJAX proxy (`services_proxy/bank/transfer`) for the identical
bad input -- confirmed by calling both directly. UI-only testing would
never have surfaced that the two surfaces diverge in error-handling
quality, which matters for anyone (a real third-party integrator, for
instance) consuming the public API directly rather than through
ParaBank's own web UI.

**Q2. How does `registerFreshCustomer()` create test data given there's no REST endpoint to create a customer at all?**

Confirmed via ParaBank's own WADL (`services/bank?_wadl`): the only
customer-related write operation is `customers/update/{id}` (update an
EXISTING customer), nothing creates one. `registerFreshCustomer()`
replicates the real `register.htm` form flow instead -- a GET to bind the
session-scoped `customerForm` (Spring's `@SessionAttributes` requires
this; a raw POST without it throws `IllegalStateException: Expected
session attribute 'customerForm'`, confirmed live), then a POST with the
form fields, using the SAME `APIRequestContext` so its cookie jar carries
the session across both calls exactly like a real browser would.

**Q3. Once a customer is registered, how does the test discover its customer ID to call the public REST API, given the registration response itself doesn't include it?**

The customerId is embedded as a JavaScript literal inside `overview.htm`'s
inline script (`"services_proxy/bank/customers/" + 26420 + "/accounts"`),
which the test fetches (same session) and extracts with a regex. From
there, every subsequent call uses the real, stateless public REST API
(`services/bank/customers/{id}/accounts`, etc.), which needs no session
at all -- confirmed live, a fresh `APIRequestContext` with zero prior
cookies can call it directly.

**Q4. What's the specific, confirmed-live discrepancy between what ParaBank's WADL advertises and what its REST endpoints actually return by default?**

The WADL lists both `application/xml` and `application/json` as available
representations for every GET/POST. In practice, a request with no
`Accept` header gets XML back -- confirmed directly via `Invoke-WebRequest`
with no headers set. Every test in this suite depends on JSON parsing
(`.json()`), so the API client fixture sets
`extraHTTPHeaders: { Accept: 'application/json' }` once, globally, rather
than trusting the WADL's documented-but-inaccurate default.

**Q5. Describe the SOAP envelope gotcha this project hit when calling ParaBank's `login` operation, and what the actual fix was.**

The WSDL declares `elementFormDefault="qualified"` on its target
namespace. An envelope with an unqualified child element --
`<username>john</username>` with no namespace prefix -- was rejected with
`soap:ClientUnmarshalling Error: unexpected element (uri:"", local:
"username")`, even though the parent `<ser:login>` element itself was
correctly namespaced. The fix: every child element also needs the `ser:`
prefix (`<ser:username>john</ser:username>`), not just the top-level
operation element -- `elementFormDefault="qualified"` applies all the way
down, not just at the first level.

**Q6. Why does this suite assert that SOAP and REST return the SAME underlying data for `login`/`getAccounts`/`transfer`, rather than testing each surface in isolation?**

Because ParaBank's WSDL operation list mirrors its REST resource list
operation-for-operation against the identical backend service
(`BankManagerImpl`/`AccountManager` underneath both) -- confirmed by
comparing the WADL and WSDL side by side. Asserting cross-surface
consistency (a SOAP `transfer` call followed by a REST `GET
accounts/{id}` showing the updated balance) is a genuinely stronger test
than verifying each protocol independently: it proves the protocol layer
really is just a thin shell over one shared service, not two
independently-implemented, possibly-diverging code paths.

**Q7. What HTTP status code does ParaBank's real REST login endpoint return for invalid credentials, and why is asserting the exact code (not just "non-2xx") meaningful here?**

400, with the plain-text body `Invalid username and/or password` --
confirmed live via a direct call before writing the test, specifically
because the UI-facing behavior (a generic "Error!" page) gives no hint
what the underlying REST status actually is. Asserting the specific code
and body locks in a real contract an API consumer would depend on; a
looser "just check it's not 200" assertion would pass even if the
endpoint later regressed to returning a 500 or a differently-worded
message, which would be a real, consumer-breaking change this test is
specifically positioned to catch.

**Q8. Playwright's `APIRequestContext` doesn't throw on non-2xx responses the way `fetch()` or a raw HTTP client sometimes does. Why does that matter for how these tests are written?**

Every test can call `await api.post(...)` and then freely inspect
`.status()` and `.text()`/`.json()` regardless of whether the server
returned 200, 400, or 500 -- no `try/catch` scaffolding needed around
calls that are EXPECTED to fail, like the non-existent-account transfer
test. This keeps negative-path tests reading exactly like positive-path
ones (arrange, act, assert on the response), rather than needing a
structurally different shape depending on whether failure is expected.

**Q9. Why does the loan-denial test assert on the literal string `error.insufficient.funds` rather than the UI's human-readable denial message ("We cannot grant a loan in that amount with your available funds.")?**

Because that's what the REST layer's raw JSON response actually contains
in its `message` field -- confirmed live. The UI's human-readable text is
a client-side lookup table (`requestloan.htm`'s own JS maps
`error.insufficient.funds` → that sentence) layered on top of the same
underlying code. Testing the REST layer directly means asserting on the
contract the API itself exposes, not re-deriving the UI's presentation
layer inside an API test.

**Q10. Both the UI-level Workflow 3 test and this suite's `rest-transfer.spec.ts` assert "no debit occurred" after a failed transfer. Why isn't the API-level version redundant with the UI-level one?**

They're checking different things that happen to look similar: the
UI-level test confirms the UI's own internal AJAX proxy path is
transactional (checked via the Accounts Overview page + a direct DB
query), while the API-level test confirms the SEPARATE, real public REST
endpoint is ALSO transactional under the identical bad input -- and, as
Q1 covers, that endpoint doesn't even fail the same way (400 vs. 500).
Two different code paths, both needing their own verification that
neither silently debits on failure, is exactly the kind of overlap that
looks redundant on the surface but isn't once you know the two surfaces
diverge elsewhere.
