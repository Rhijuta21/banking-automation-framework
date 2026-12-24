# Cross-Browser Testing

What actually differed across Chromium, Firefox, and WebKit while
building this project, and how each real difference was found and fixed
-- not a generic "browsers sometimes differ" discussion.

---

**Q1. What's the actual, confirmed cross-browser difference this project found in how `document.title` updates relative to the DOM after a form submission?**

In WebKit specifically, a `page.title()` read immediately after a
`register.htm` POST intermittently returned the OLD pre-submit title even
though the real success heading and confirmation paragraph were already
present in the rendered DOM -- confirmed directly via a WebKit failure's
page snapshot, which showed the post-success content fully rendered while
the assertion on `page.title()` still failed. Chromium and Firefox didn't
exhibit this. The fix moved the success check off `document.title`
entirely, onto the rendered confirmation heading instead -- a signal that
doesn't depend on any engine's specific title-update timing.

**Q2. Even after switching to the heading-based check, WebKit still failed intermittently (confirmed: roughly 1 in 5 runs). What does that reveal about the difference between "found the right signal" and "waited for it correctly"?**

Finding the right signal to check isn't the same problem as waiting for
it correctly. The heading check still used a one-shot `isVisible()` --
correct in principle, but still racing the exact moment WebKit finished
updating the DOM in that specific run. The actual fix was a SECOND,
separate change: wrapping the check in `locator.waitFor({state:
'visible', timeout: 5000})`, which retries rather than checking once.
Two distinct bugs, both real, surfaced by the same symptom.

**Q3. Describe the `<option>`-element visibility issue and why it affected ALL THREE browser engines equally, rather than being a single-browser quirk.**

`page.waitForSelector('#fromAccountId option')`'s default wait state is
`'visible'`. An `<option>` element has no rendered bounding box outside
an opened `<select>` dropdown in ANY engine -- this isn't a cross-browser
inconsistency, it's a consistent, correct behavior across Chromium,
Firefox, and WebKit that simply didn't match the assumption behind the
original wait condition. Confirmed: all three hung the full 45-second
timeout identically. The fix (`{ state: 'attached' }`) applied uniformly
once the real cause was understood, with no per-browser special-casing
needed.

**Q4. Why does this project run Selenium's cross-browser matrix as `[chrome, firefox]` rather than also including a WebKit-based browser like Safari?**

Selenium's own cross-browser story for WebKit/Safari specifically is
weaker than Playwright's (no first-class, CI-friendly WebKit driver
comparable to Playwright's bundled WebKit build), and GitHub-hosted
Ubuntu runners don't have Safari available at all. The Playwright stack
already covers WebKit as its third `project`, so cross-engine coverage
exists in the SUITE as a whole even though the Selenium half of it
specifically covers only Chromium-family and Gecko-family browsers.

**Q5. What's the actual mechanism behind `DriverFactory`'s browser-specific headless flags (`--headless=new` for Chrome vs. `-headless` for Firefox), and why can't one flag work for both?**

Different browsers, different command-line flag conventions entirely --
there's no shared standard here. Chrome's modern headless mode
specifically needs `--headless=new` (the older bare `--headless` is a
different, now-deprecated mode with its own quirks); Firefox uses a
single-dash `-headless`. `DriverFactory.createChromeDriver()`/
`createFirefoxDriver()` are two genuinely separate code paths for exactly
this reason -- there's no abstraction that papers over browser vendors'
own CLI differences, so the framework has to know about each one
explicitly.

**Q6. Why does `DriverFactory` maximize the window only when NOT headless, and is that the same reasoning in both Chrome and Firefox?**

Yes, same reasoning, same fix shape in both: `window().maximize()` is
unreliable specifically in headless mode across both browsers (can
silently leave a small default viewport), so headless runs instead get an
explicit fixed size (`--window-size=1440,900` for Chrome,
`--width=1440 --height=900` for Firefox) that doesn't depend on
`maximize()` actually working. The underlying problem (headless
`maximize()` being unreliable) and its fix (an explicit size instead) are
the same concept; only the flag syntax differs per browser.

**Q7. This project's `playwright.config.ts` runs all three browser `projects` sequentially within a single worker (`workers: 1`) rather than in parallel. Why, given ParaBank test data is per-test-unique (unlike the sibling ecommerce project's shared-product race)?**

Mainly a consistency and resource-predictability choice rather than a
data-race necessity here -- since each test registers its own fresh
customer, there isn't the specific shared-mutable-state hazard the
sibling ecommerce project found and fixed with its own `workers: 1`
setting. Running sequentially does mean a single, predictable Docker
container handles one test's worth of load at a time rather than three
browsers' concurrent requests, which simplifies reasoning about ParaBank
container resource limits during local development and CI runs alike.

**Q8. Why does the project's `requestloan.htm`/`transfer.htm`/`findtrans.htm` AJAX-timing behavior need to be verified per-browser at all, if the underlying HTTP calls are identical regardless of which browser makes them?**

The HTTP call IS identical, but each browser engine's own event-loop/
rendering-pipeline timing around "when does the DOM actually reflect a
completed fetch/XHR" is not guaranteed identical, and this project found
real, confirmed differences in exactly that dimension (Q1, Q2) even
though the underlying ParaBank response was the same in every case. The
lesson generalizes: testing "does my wait condition hold" across engines
matters even when the server-side behavior under test is provably
identical, because the CLIENT-side timing around observing that behavior
is where engines can genuinely diverge.

**Q9. How would you explain, to someone skeptical of the value of three-way browser coverage for an internal QA tool (as opposed to a public-facing consumer site), why this project still found it worthwhile?**

Every one of the three cross-browser-specific bugs this project actually
found and fixed (title-update race, visibility-wait race, repeated twice)
was found specifically BECAUSE WebKit was in the test matrix, not
Chromium or Firefox. A project that only ran Chromium would have shipped
with that race condition latent and unnoticed -- it's not a hypothetical
concern invoked to justify coverage, it's the literal, confirmed value
this project's own cross-browser runs delivered during its own
development.

**Q10. What would the practical cost have been of discovering the `<option>`-visibility bug in `nightly-regression.yml`'s scheduled run instead of during active development?**

A failure discovered a day later, disconnected from the specific change
that introduced it, requiring separate investigation to even identify
WHICH recent commit caused the regression -- versus discovering it
immediately while actively building Workflow 4, with full context of
exactly what had just changed. This is the practical argument for running
the full local suite (all three Playwright projects) during active
development rather than relying on CI's scheduled run as the first place
a cross-browser issue would surface.
