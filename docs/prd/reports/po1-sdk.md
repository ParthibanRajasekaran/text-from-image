# PO review, slice po1-sdk: library matchers and OCR core (@rendercheck/sdk 0.9.1)

Repo: `/private/tmp/claude-501/-Users-anushkaparthiban/ec2fae37-f4fa-4dd1-88fa-f423297bb847/scratchpad/fix`, package `packages/rendercheck`.
Probe script: `.../review/po/probe.cjs` (run against built `dist/core`). Vitest for the slice (verify, matcher, cypress, locale, text): 5 files, 46 tests, all pass. Paths below are relative to `packages/rendercheck` unless stated.

## 0. Where the acceptance criteria live

- **No OpenSpec spec covers this slice.** `openspec/specs/` holds ai-image-provenance, provenance-*, repo-contributor-experience, site-*; none has a scenario for `toShowText`, `cy.matchText`, `verifyText`, regions, thresholds or locale matchers.
- `STABILITY.md` says outright: "The Playwright and Cypress matchers and the `verify` and `read` commands are documented in the README. No schema or test backs a stability promise for them, and this page makes none." So there is no versioned contract and no policy for breaking the core product surface.
- The effective criteria are therefore README claims (`README.md` repo root, `packages/rendercheck/README.md`), site copy (`pages/Developers.tsx`, `pages/CypressOcrTesting.tsx`, `pages/PlaywrightOcrTesting.tsx`), doc comments and the example suites. They are quoted below.

## 1. Features and criteria, with verdicts

Verdict key: Met / Partly / Not met / Unverifiable.

### F1. `toShowText` on a Page or Locator (Playwright)
| # | Claim (source) | Verdict | Evidence |
|---|---|---|---|
| 1.1 | "takes a screenshot, reads it with OCR on your machine, and fails ... with a clear message" (README l.5) | Met | `src/playwright/matcher.ts:25-31`; `__tests__/matcher.spec.ts` "fails with the structured message"; example `checkout.spec.ts`. |
| 1.2 | "`toShowText` retries until it passes or `timeout` (default 5000 ms)" (README l.53) | Met | `matcher.ts:57-68`; tests "retries until..." and "gives up after the timeout". Retry also applies to `.not`. |
| 1.3 | "One element: also compared with its DOM text (innerText)" | Met | `matcher.ts:30`, `verify.ts:100-125`; test "for a locator, compares the DOM text with the pixels". |
| 1.4 | "Only part of the screenshot (CSS pixels from its top-left corner)" (README l.46) vs Options table "screenshot pixels" (README l.442, Developers.tsx l.320) | Partly | Playwright uses `scale:'css'` so CSS px is true (`matcher.ts:26`). Same option is "screenshot pixels" in the table and on the site; for Cypress it is screenshot pixels (see F2). No test for a region on a DPR 2 page. |
| 1.5 | `await expect(page).not.toShowText('Total: €14.00')` reads as "the text is not shown" | Partly | `.not` is implemented as "report.pass === false" (`matcher.ts:59,65`), and `pass = !failure`. So `.not.toShowText('X')` also passes when X IS on screen but LOW_CONFIDENCE, INSUFFICIENT_CONTRAST or DOM_MISMATCH. See G1. |
| 1.6 | Failure message example (README l.17-20) | Met | Exact format reproduced by `verify.ts:105-111`, asserted by regex in the matcher test and in the Cypress example. |
| 1.7 | "Requires ... `@playwright/test` (>= 1.40)" (README, Developers.tsx l.267, peerDependencies) | Unverifiable | CI installs only 1.64.1 (`package.json` devDependencies; `quality.yml` job `rendercheck-sdk` runs `npm ci`). 1.40 to 1.63 are never run. See G4. |
| 1.8 | `.not` on a failing toShowText does not write failure records | Met | `matcher.ts:72` records only when `wantPass`. |

### F2. Cypress adapter (`cy.matchText`, plugin `registerRenderCheck`)
| # | Claim | Verdict | Evidence |
|---|---|---|---|
| 2.1 | Setup as in README l.82-101 works | Met | `examples/cypress` runs 5 specs; CI runs it on Cypress 13 and 16.7.0 (`quality.yml`, last two steps). |
| 2.2 | "Tested on Cypress 13 and 16.7.0 ... 5 specs" (package README) | Met | 5 `it(` in `examples/cypress/cypress/e2e/checkout.cy.js`; both CI steps present. |
| 2.3 | Site: "has been run in Cypress 13 only" (`Developers.tsx:227`), "Tested in Cypress 13.17" (`CypressOcrTesting.tsx:55,64`) | Not met (stale) | Contradicts README and CHANGELOG 0.9.0, which add 16.7.0. CI uses floating `cypress@13`, so "13.17" is also not pinned. See G6. |
| 2.4 | "`cypress` (>= 12)" | Not met | Cypress 12 never run. Peer range is `>=12.0.0`; CHANGELOG 0.9.0 admits 16.7.0 is "compatibility coverage, not a change to the supported peer dependency range". Claim is an unverified floor. See G4. |
| 2.5 | `cy.matchCurrency` / `cy.matchDate` (README l.69) | Partly | Implemented (`cypress/index.ts:94-111`), type-declared. No test in `__tests__/cypress.spec.ts` or the Cypress example exercises them; only command registration of `matchText` is asserted (l.33). See G5. |
| 2.6 | Options "shared by `toShowText`, `cy.matchText` and `verifyText`" (Developers.tsx l.315) | Partly | Same type, but `timeout`/`interval` behave differently: Cypress throws at timeout, no `.not` form exists, and the screenshot is `cy.screenshot` (viewport or element, `fullPage` mapped to `capture:'fullPage'`). `.not` for Cypress is undocumented and unsupported. See G3. |
| 2.7 | Failure records work from Cypress | Met | `plugin.ts:29-34` records and clears. Test "verifies a base64 screenshot" covers the task. |
| 2.8 | Package import paths `@rendercheck/sdk/cypress` and `/cypress/plugin` | Unverifiable | Example uses `require('../../dist/cypress/plugin')` and `require('../../../../dist/cypress')`, never the published exports map. No pack-and-install smoke test. See G7. |

### F3. Core `verifyText` / `evaluateOcr` / `recognize`
| # | Claim | Verdict | Evidence |
|---|---|---|---|
| 3.1 | `verifyText({image, expected, options})` returns a report with `pass`, `failure`, `message` (README l.425-434) | Met | `verify.ts:76-162`; `verify.spec.ts` 11 tests. |
| 3.2 | Four failure kinds NOT_FOUND, DOM_MISMATCH, LOW_CONFIDENCE, INSUFFICIENT_CONTRAST with a clear message each | Met | Probed: confidence 96 vs 99.9 gives "Found text ... but OCR confidence was 96%, below the required 99.9%"; contrast gives per-word ratios with rgb colours. |
| 3.3 | "No API key, no upload, no network", "nothing is downloaded" | Met | `ocr.ts` reads bundled traineddata, `cacheMethod:'none'`; `test:offline` runs in CI under `unshare`. |
| 3.4 | `exact`: "the region's text must equal the expected text" | Partly | `verify.ts:45` compares the whole joined OCR text, not the region's line. Tested (`verify.spec.ts` "exact mode"). Name says region, behaviour is whole OCR output (with a Locator it is the whole element). Mostly wording. |
| 3.5 | `ignoreCase` default false; "`PAY NOW` is not `Pay now`" | Met | `verify.spec.ts` "case-sensitive unless told otherwise". Probe: `ignoreCase:true` with DOM text of differing case passes. |
| 3.6 | `minContrastRatio` "off unless set"; "e.g. 4.5 or 3" | Partly | Works. `minContrastRatio: 0` and negative values are silently "pass". Non-numeric (CLI `abc` becomes NaN) silently disables the check. See G2. |
| 3.7 | `minConfidence` 0-100, default 80 | Partly | Library takes any number. CLI `--min-confidence abc` becomes NaN and the gate is silently off (probe: exit 0, "PASS"). MCP validates `0..100` with zod; library and CLI do not. See G2. |
| 3.8 | `region` honoured, boxes in full-image pixels | Partly | Test "restricts OCR to a region and keeps full-image coordinates". Out-of-range or oversized regions behave badly. See G8. |
| 3.9 | `lang` / `langPath` for other languages | Not met for failure behaviour | A missing language file crashes the process with an uncaught exception. See G9. |
| 3.10 | Contrast "measured on pixels ... an estimate" | Met | Documented limitation; `analyzeWordContrast`; white-on-#FEFEFE test gives 1.01:1. |
| 3.11 | "The DOM contains this text, but it is not visible..." hint | Met | `verify.ts:113-115`; Cypress example "covered" spec. |
| 3.12 | DOM_MISMATCH message shows the DOM text | Partly | Probe: DOM text `TOTAL: €14.00 Extra` is printed as `"[total: €14.00 extra]"`. The message lowercases it (`verify.ts:123` passes `true` for ignoreCase) even when case-sensitive mode is on. See G10. |

### F4. Locale matchers (`toShowCurrency`, `toShowDate`, `cy.matchCurrency`, `cy.matchDate`, `expectedCurrency`, `expectedDate`)
| # | Claim | Verdict | Evidence |
|---|---|---|---|
| 4.1 | Expected text from `Intl`, e.g. `1.234,50 €`, `04/03/2026` | Met | `locale.ts:36-54`; `locale.spec.ts`, `matcher.spec.ts` tests at l.113-126; example `locale.spec.ts`. |
| 4.2 | Failure hints "The screen shows USD ($14.00), not GBP (£14.00)." / "The date is formatted for en-US ..." | Met | `locale.ts:71,87`; matcher test names the currency on screen. |
| 4.3 | "Dates use UTC unless you pass `dateTimeZone`" | Met | `locale.ts:53`. Note the Cypress type names it `dateTimeZone` too; consistent. |
| 4.4 | "Direction marks and non-breaking spaces are ignored in every comparison" | Partly | `normalizeText` strips bidi marks and collapses `\s+` (which covers NBSP and U+202F), but narrow no-break space U+202F and U+2009 handling relies on `\s`; `visibleText` handles them for the expected text. Works for de-DE and fr-FR in tests; no test for fr-FR (U+202F thousands separator) or ar-EG digits. Unverified rather than wrong. |
| 4.5 | `ar-EG` picks `ara`, "Arabic locales use Arabic-Indic digits ... fails" | Unverifiable | `ocrLangFor` maps it (`locale.ts:96-100`), but `withLang` only applies it when `langPath` is set (`matcher.ts:110`). No test with real Arabic data. |
| 4.6 | Currency `display` | Partly | Type allows `'narrowSymbol'`, README documents `'symbol' (default), 'code' or 'name'` only. Undocumented value. |
| 4.7 | Site documents the locale matchers | Met | Present in `pages/PlaywrightOcrTesting.tsx` and `pages/CypressOcrTesting.tsx`; absent from the `Developers.tsx` reference. |

### F5. Failure message quality and failure records
| # | Claim | Verdict | Evidence |
|---|---|---|---|
| 5.1 | Message states expected, what OCR read, confidence, character diff, region | Met | `verify.ts:105-116`, `regionNote` appended on all failures. |
| 5.2 | Negative message "Expected NOT to find text ..." | Partly | `matcher.ts:93`. It omits the region and never says that the text passed the confidence and contrast thresholds; and a `.not` that "fails" because the text is there prints only the read line. Acceptable, thin. |
| 5.3 | Records written once after last retry; a retry that passes removes it; off outside GitHub Actions unless env set | Met | `matcher.ts:72-89`, `failures.ts:37-41`; tests in `failures.spec.ts` and the matcher test at l.85. |
| 5.4 | Region out of image, or `width <= 0` | Not met | Message says "OCR read no text" and prints the region, but never says the region is outside or invalid; raw Leptonica lines are written to stderr ("Error in boxClipToRectangle: box outside rectangle", "Error in pixCreate: pixd not made"). See G8. |

### F6. Documented compatibility matrix versus what CI tests
| Documented | CI actually runs (`.github/workflows/quality.yml`) | Verdict |
|---|---|---|
| Node 18+ (README, site, `engines`) | SDK job Node 24.x only; root job Node 22.x; release Node 24 | Not met: 18, 20 untested. |
| `@playwright/test` >= 1.40 | 1.64.1 (lockfile devDependency), Chromium only | Not met: floor and Firefox/WebKit untested. |
| `cypress` >= 12 | `cypress@13` (floating latest 13) and `16.7.0`, Electron, Linux only | Partly: 12, 14, 15 and other browsers untested. README says so for "other versions and browsers". |
| Linux, macOS, Windows implied (no OS stated) | ubuntu-latest only | Unverifiable. Failure-record `callSite` and path handling include Windows-style splitting (`failures.ts:44-62`) but no Windows test exists. |
| Unit tests drive the Playwright matcher | `fakePage` stub in `matcher.spec.ts` | The real `Page.screenshot` API is only exercised by the example suite. Fine, but see G4 for version coverage. |

## 2. Consistency across surfaces

- **Option parity library / CLI / MCP.** Library has `lang`, `langPath`, `dom`, `fullPage`, `timeout`, `interval`. CLI `verify` has `--ignore-case --exact --min-confidence --min-contrast --region` only (`src/cli/index.ts:113-121`), no `--lang`/`--lang-path`. MCP `verify_text` has `ignore_case, exact, min_confidence, min_contrast_ratio, region` (`src/mcp/server.ts:38-43`), no language. This is a reasonable subset but the README Options table does not say which options exist on which surface.
- **Validation differs by surface.** MCP: `min_confidence` 0..100, `min_contrast_ratio` 1..21 (zod). CLI and library: unchecked. The same bad value passes silently on two surfaces and is rejected on the third.
- **Naming.** `minContrastRatio` (library) vs `--min-contrast` (CLI) vs `min_contrast_ratio` (MCP). `ignoreCase` vs `--ignore-case` vs `ignore_case`. Consistent mechanically; the CLI short form is the only outlier.
- **Matcher naming.** `toShowText/Currency/Date` (Playwright) vs `matchText/Currency/Date` (Cypress). Documented, deliberate.
- **Pixel space.** Playwright region = CSS px; Cypress region = Cypress screenshot px; CLI region = image px; docs call all of them "screenshot pixels". Only the Playwright README example says CSS.
- **Exit codes** CLI verify: 0 pass, 1 assertion failed, 2 error (stated in README and `--help`). Not checked here beyond `--region 5000..` returning a non-zero exit (observed exit 1). Bad numeric flags return 0 (G2).
- **Docs versus site.** Cypress version statement differs (G6). Site `Developers.tsx` says "Node >=18" like README. Site Options block matches README Options table except `exact` wording, which is identical.
- **STABILITY.md** excludes this whole slice from any promise, while README and site present it as the primary product and the repo README quickstart leads with it.

## 3. Gaps

### G1. `.not.toShowText` passes when the text is on screen but fails a threshold
- Severity: high.
- Evidence: `verify.ts` returns `pass = !failure`; `matcher.ts:59,65` treats `.not` as `report.pass === false`. Probe: white-on-#FEFEFE text that OCR reads at 95% gives `pass=false, failure=INSUFFICIENT_CONTRAST`, so `expect(page).not.toShowText('Total: $14.00', { minContrastRatio: 4.5 })` passes although the text is on screen. Same for `minConfidence` higher than the read confidence, and for a Locator with DOM_MISMATCH.
- Impact: a negative assertion ("the old price must be gone") silently passes while the price is still visible but faint or mis-read. This is the worst kind of false green for a verification tool.
- Fix: in `src/playwright/matcher.ts`, when `this.isNot`, evaluate presence only: pass-for-`.not` = `failure === 'NOT_FOUND'` (or add `report.found` to `VerifyReport` and use it). Ignore `minConfidence`, `minContrastRatio`, `dom` for the negative form, or document that they are ignored. Acceptance test in `__tests__/matcher.spec.ts`: `run(fakePage(fx('white-on-fefefe')), 'Total: $14.00', {minContrastRatio: 4.5}, true)` must report `pass:true` from the matcher (meaning `.not` fails) and the message must say the text is shown. Add the same for `minConfidence: 99.9`. Add a note to README under `.not`.

### G2. Non-numeric or out-of-range thresholds silently disable the check
- Severity: high (CLI/library), medium (MCP is fine).
- Evidence: `node dist/cli/index.js verify __tests__/fixtures/total-usd.png --expect 'Total: $14.00' --min-confidence abc` prints `PASS ... (confidence 96%)` and exits 0; `--min-contrast abc` and `--min-contrast 0` also PASS. Cause: `Number('abc')` is NaN, `ev.confidence < NaN` and `ratio < NaN` are false (`verify.ts:128,144`; `src/cli/index.ts:118-119`). Library also accepts `minConfidence: 150` (always fails with a nonsense message) and negative values.
- Impact: a CI gate typed with a typo (`--min-contrast 4,5`) goes green forever.
- Fix: in `src/core/verify.ts` validate options at the top of `verifyText` (finite, `minConfidence` 0..100, `minContrastRatio` >= 1 and <= 21, region fields finite, width/height > 0) and throw `RenderCheck: ...`; in `src/cli/index.ts` reject NaN with exit 2. Acceptance: tests in `verify.spec.ts` for each bad value throwing; CLI test `--min-confidence abc` exits 2 with a message; MCP schema unchanged.

### G3. Cypress has no negative form and the shared "Options" contract is not true for it
- Severity: medium.
- Evidence: `cypress/index.ts` has no negation handling; `cy.get(x).should('not...')` is not applicable because `matchText` is a command, and the README never says `.not` is Playwright-only. Site and README describe options as "shared by toShowText, cy.matchText and verifyText".
- Impact: a user cannot assert absence in Cypress and is not told so; `timeout: 0` semantics differ (Cypress throws once, Playwright reports a matcher failure).
- Fix: either add `cy.notMatchText` (or an `{ not: true }` option) in `src/cypress/index.ts` using the same presence-only semantics as G1, or state in README and `Developers.tsx` that absence checks are Playwright-only. Acceptance: Cypress example spec "notMatchText passes on the euro variant" (or a doc line in both README and site).

### G4. Compatibility matrix is documented wider than it is tested
- Severity: medium.
- Evidence: README "Node 18+, Playwright >= 1.40, cypress >= 12" and `peerDependencies`; CI: Node 24 (SDK), Playwright 1.64.1, Cypress 13.x and 16.7.0, Linux only (`quality.yml`).
- Impact: users on Playwright 1.40-1.5x, Node 18/20 or Cypress 12 get an untested promise; a break (for example `scale: 'css'` or `animations` options, `baseExpect.extend` typing) would ship unnoticed.
- Fix: add a matrix to the `rendercheck-sdk` job: `node-version: [18.x, 20.x, 24.x]` for `npm test` (vitest 4 may need Node 20+, so run the built package smoke test on 18 instead) and a Playwright example run with `@playwright/test@1.40.0` and `latest`; run `cypress@12` or lower the documented floor to 13. Add a table "Tested versions" to the package README. Acceptance: CI job names show each combination green; README table matches.

### G5. Cypress locale commands and the Cypress retry path are untested
- Severity: medium.
- Evidence: `__tests__/cypress.spec.ts` asserts registration of `matchText` and the task; example specs (5) never call `matchCurrency`, `matchDate`, `region`, `fullPage`, or the retry loop (all failing specs use `timeout: 0`). The retry branch `cy.wait(interval).then(run)` (`cypress/index.ts:84`) is unexercised.
- Impact: the default behaviour (5 s retry) of the primary Cypress command has no test; regression would only show on a real project.
- Fix: add specs to `examples/cypress/cypress/e2e/`: a page variant that changes text after 500 ms (assert `matchText` passes with default timeout), plus `cy.matchCurrency(14, {currency:'USD', locale:'en-US'})` pass and a wrong-currency fail with the hint line. Acceptance: both CI Cypress steps stay green and the new specs fail if the retry code is removed.

### G6. Site and README disagree on tested Cypress versions
- Severity: low-medium.
- Evidence: `pages/Developers.tsx:227` "run in Cypress 13 only"; `pages/CypressOcrTesting.tsx:55,64` "13.17"; package README and CHANGELOG 0.9.0 "13 and 16.7.0". CI installs `cypress@13` unpinned.
- Impact: contradictory claims about support on the product's own site; the "13.17" value is not what CI guarantees.
- Fix: update the three site strings to "Cypress 13 and 16.7.0 (Electron, Linux)", or pin CI to the exact version and cite it. Acceptance: a grep for "Cypress 13" in `pages/` matches the README wording.

### G7. Published import paths are never exercised
- Severity: medium.
- Evidence: examples import `../../dist/...` by relative path (`examples/cypress/cypress.config.js:11`, `cypress/support/e2e.js`); Playwright example loads from a file URL. `release-rendercheck.yml:46` only checks that files exist. Nothing runs `npm pack` then installs and imports `@rendercheck/sdk/playwright`, `/cypress`, `/cypress/plugin`, `/core` in both ESM and CJS.
- Impact: an exports-map or type-resolution mistake (for example `moduleResolution: node16`) would ship.
- Fix: add a CI step that packs the tarball, installs it in a temp project with `"type":"module"` and a CJS twin, imports each subpath, and runs `tsc --noEmit` on a one-line consumer using `moduleResolution: bundler` and `node16`. Acceptance: step fails if a subpath is removed from `exports`.

### G8. Invalid or oversize `region` gives misleading results and raw engine noise
- Severity: medium.
- Evidence: region `{x:5000,y:5000,width:10,height:10}` on a 520x110 image: message "OCR read no text" plus Leptonica "Error in boxClipToRectangle" on stderr. Region `0,0,5000,5000` on `total-usd.png` (which passes with no region at 96%) fails with `OCR read "[© Total: 14.00]" (Confidence: 26%)`, exit 1. Width `-1` is clamped to 1 and reported as "no text". `src/core/ocr.ts:95-101` clamps but never intersects with the image.
- Impact: a region slightly larger than the viewport (easy on DPR or viewport changes) turns a passing assertion into a confusing failure.
- Fix: in `src/core/verify.ts` decode the image size, intersect the region with it, reject empty or invalid regions with `RenderCheck: region ... is outside the 520x110 image`, and use the intersected rectangle in `recognize`. Acceptance: tests that an oversize region passes the same as no region, and that a fully outside region throws a specific message and writes nothing to stderr.

### G9. Missing language data crashes the process
- Severity: high for non-English users.
- Evidence: probe `verifyText({... options:{lang:'xyz'}})` terminated Node with an uncaught `Error: ENOENT ... xyz.traineddata.gz` thrown from tesseract worker (`createWorker.js:247`) through `process.nextTick`; `try/catch` around `verifyText` did not catch it. Reproduced path: `toShowCurrency` with `locale: 'ja-JP'` and `langPath` set to a folder lacking `jpn.traineddata.gz`. Docs promise "download the `.traineddata` file and set `langPath`" with no error behaviour.
- Impact: in Playwright the worker process dies, in Cypress the plugin process dies, with a stack trace instead of an assertion message.
- Fix: in `src/core/ocr.ts` check `fs.existsSync(path.join(langPath, lang + '.traineddata.gz'))` before `createWorker` (also try `.traineddata`), throw `RenderCheck: no language data for "jpn" in <dir>. Download jpn.traineddata.gz and set langPath.` Acceptance: `verify.spec.ts` test expecting a rejected promise with that message and the process alive.

### G10. DOM_MISMATCH message lowercases and bracket-quotes the DOM text
- Severity: low.
- Evidence: probe printed `DOM text: "[total: €14.00 extra]"` for input `TOTAL: €14.00 Extra`. `verify.ts:123` uses `normalizeText(domText, true)` regardless of `ignoreCase`; truncates at 200 chars without an ellipsis.
- Impact: in case-sensitive mode, a case difference is hidden in the very message meant to explain a mismatch.
- Fix: use `normalizeText(domText, ic)` and add `…` when truncated. Acceptance: a `verify.spec.ts` assertion that the printed DOM text keeps its case.

### G11. No written acceptance contract or stability promise for the core product
- Severity: medium (process).
- Evidence: no `openspec/specs/*` capability for matchers or `verifyText`; `STABILITY.md` explicitly makes no promise for them; the CHANGELOG would announce breaking changes for provenance only.
- Impact: the most-used surface can change message text, option defaults (`minConfidence` 80) or `exact` semantics in a patch release; third parties (CI parsers of "Expected to find text ...", the GitHub Action reading failure-record `version: 1`) have no contract.
- Fix: add `openspec/specs/sdk-matchers/spec.md` with scenarios for each verdict in section 1 (found, not found, low confidence, contrast, DOM mismatch, `.not` semantics, region, retry, locale hints, failure record), add a "Matchers and verify" section to `STABILITY.md` naming options and `FailureKind` values as stable and message wording as not. Acceptance: each scenario maps to a named test.

### G12. `exact` description and scope
- Severity: low.
- Evidence: README "the region's text must equal"; code compares all OCR text (`verify.ts:43-45`). With a full-page screenshot, `exact` almost never passes unless a region or Locator is used.
- Fix: reword to "everything OCR reads in the screenshot, region or element must equal the expected text" in README, `Developers.tsx` l.322, CLI help, MCP description. Acceptance: grep shows identical wording.

## 4. Fine but undocumented

- `DEFAULT_MIN_CONFIDENCE` and `evaluateOcr` are exported from `src/core` (`verify.ts:11,35`); `evaluateOcr` is "pure, no OCR" and handy for custom tests, but not in the README.
- `shutdown()` is exported from `@rendercheck/sdk/playwright` and `/core`; engines stop themselves 3 s after last use (`ocr.ts:41`); neither fact is in the docs, only the Cypress `after:run` hook uses it.
- OCR engine is reused per (lang, langPath) between assertions (`ocr.ts:39-60`); performance advice is absent from docs.
- `toShowCurrency` accepts `display: 'narrowSymbol'`.
- `.not.toShowText` also retries for up to `timeout` before passing, so a negative check that is true immediately returns fast, and a false one waits 5 s. Not mentioned.
- Failure records contain `version: 1` and are keyed by file, line, test title and expected text (`failures.ts:107`), so two identical assertions on one line overwrite each other. Not documented, and not covered by `STABILITY.md`.
- `callSite` skips frames under `node_modules` and `/rendercheck/dist/`, so a project whose own path contains `node_modules` (monorepo tooling) gets no line number. Undocumented edge.

## 5. Documented but not true (or not shown to be true)

1. "Requires Node 18+, `@playwright/test` (>= 1.40) or `cypress` (>= 12)": never run below Node 22/24, Playwright 1.64.1, Cypress 13 (G4).
2. Site: "run in Cypress 13 only", "Tested in Cypress 13.17": contradicted by the package README and CHANGELOG (G6).
3. `expect(page).not.toShowText(x)` implies absence; actually passes when x is on screen but too faint, below `minConfidence`, or contradicted by the DOM (G1).
4. `region` "in screenshot pixels" (README table, site) while Playwright treats it as CSS pixels, and Cypress as screenshot pixels (G1/F1.4; fold into G12-style wording fix).
5. "Options shared by toShowText, cy.matchText and verifyText": `.not`, retry-then-throw and `timeout: 0` semantics differ (G3).
6. `exact`: "the region's text" is whole OCR output (G12).
7. README quickstart "fails ... when the rendered text is ... not there at all" holds, but "Plays well with CI" is not backed for Node 18/20 or non-Linux (G4).
8. Using `lang`/`langPath` is presented as supported; a missing file kills the process (G9).

## 6. Summary counts (criteria rows in section 1 only)

Met 17, Partly 12, Not met 4 (2.3, 2.4, 5.4, F6 Node row; 3.9 counted as Not met, so 5 including it), Unverifiable 4 (1.7, 2.8, 4.5, F6 OS row).
Gaps: 1 blocker-class false green (G1, rated high), high: G1, G2, G9; medium: G3, G4, G5, G7, G8, G11; low: G6, G10, G12.
