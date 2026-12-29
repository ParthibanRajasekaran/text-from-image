# Product requirements: RenderCheck

Status: draft 1, 2026-12-28, updated 2026-12-29 with fixes merged since (marked **Fixed** with the pull request). Source: seven product owner assessments of every shipped feature against its written acceptance criteria, and four market studies. Exploratory QA (five architects) and design studies (three consultants) are summarised in sections 9 and 10.

Every finding here has evidence in a report under [reports/](./reports). Where a report says "unverified", this document says so too. Counts in the reports are approximate: the reviewers tallied by hand and one of them says its own totals do not add up. Treat the gap register, not the counts, as the deliverable.

## 1. Product statement

RenderCheck is an offline verification toolkit for AI-era output. It checks what a screen actually shows and what an image file actually claims, locally, and says plainly what it cannot tell you.

- **Screen verification.** Playwright and Cypress matchers, a CLI and an MCP server read rendered pixels with OCR and fail when the visible text is wrong, too faint, clipped or missing, even when DOM assertions pass.
- **Provenance reading.** A reader for the metadata an image file already carries (C2PA manifests without signature validation, XMP and IPTC `DigitalSourceType`, ComfyUI and Automatic1111 PNG text chunks), with four outcomes, a diff mode that shows whether a claim survived processing, a CI gate and published JSON Schemas.
- **Boundaries that do not move.** Metadata only, no pixel classifier, no network, never says an image is "not AI", `conclusive` is always false. See [ADR 0002](../adr/0002-metadata-only-provenance.md).

Current status: package 0.9.1, developer beta, one maintainer, no recorded customers, no paid tier.

## 2. Users and jobs

From the market studies ([ba1](./reports/ba1-ui-verification.md), [ba2](./reports/ba2-provenance-ecosystem.md), [ba3](./reports/ba3-mcp-agents.md), [ba4](./reports/ba4-niche-traffic.md)):

| User | Job | Why RenderCheck |
| --- | --- | --- |
| QA and front-end engineers | Catch text that the DOM has but the user cannot read | Free, offline, needs no baseline images, text-first |
| Teams building with coding agents | Let an agent check what a UI really rendered | MCP tools, local, no keys |
| Media, CMS and design-system pipelines | Check that an AI claim in metadata survives resize and re-encode | Diff mode and a CI gate, which the studies found nobody else offers (one source unverified) |
| Researchers and trust-and-safety engineers | Read generator metadata honestly, in bulk | Offline, schemas, no verdicts |

Weakest target, to avoid: consumer "is it fake" detection. Classifiers in that space have documented false-positive problems, and our boundaries rule the claim out.

## 3. Feature inventory and status

Written acceptance criteria exist only for provenance, the site and the contributor experience (`openspec/specs`). For the matchers, the Action, packaging and the free tools the criteria were taken from READMEs, site copy and examples, which is itself a gap.

| Feature | Surfaces | Criteria source | Assessment |
| --- | --- | --- | --- |
| Screen matchers and OCR core | Playwright, Cypress, library | README and site only | Mostly works; three high-severity correctness gaps, compatibility matrix untested |
| `verify` and `read` | CLI, MCP | README only | Crash on non-image input, unvalidated input |
| Provenance reader | CLI, MCP, library | `ai-image-provenance` spec | Conforms to spec; coverage and silence-about-coverage gaps |
| Provenance diff, folder mode | CLI, MCP, library | `provenance-comparison` spec | Strongest slice; schema invariants and strict folder gate missing |
| JSON Schemas, stability policy | package, site | `provenance-report-schemas` spec | Shipped; promises only partly enforced; matchers excluded |
| GitHub Action | Action, examples | none written | Documented ref does not exist |
| Packaging, release, registries | npm, MCP Registry | none written | Release gate checks files exist, not that the package works |
| Developer pages of the site | home, product, docs, provenance, changelog | site specs | Home and provenance good; About, Product, Developers, Contact stale |
| Free browser tools and converters | image-to-text, converters, redact, debt score, gallery, challenge lab | none | Two pages make false claims; four are dead ends |

## 4. Consistency across features

1. **Exit codes.** `provenance` follows 0 report, 1 gate, 2 invalid or error. `verify` and `read` crash with exit 1 on bad input, which collides with "assertion failed". `STABILITY.md` says exit 0 for "a report was produced" but an `invalid` report exits 2.
2. **Input handling.** The provenance tools validate size, file type and base64. `verify_text` and `read_text` use an older loader with none of that, and base64 silently wins when both inputs are given.
3. **Threshold validation.** MCP validates `min_confidence` and `min_contrast`. The CLI and the library do not, so a typo passes.
4. **Result shape.** Only `compare_provenance` sets `structuredContent`. Argument-schema errors return plain text, not the `{error}` object the policy describes.
5. **Stability promises.** Cover provenance only. The matchers and `verify`, the most used surfaces, have none, and a CI parser could break on a patch release.
6. **Support claims.** Package README: Node 18+, Playwright 1.40+, Cypress 12+. CI: Node 24, Playwright 1.64.1, Cypress 13 and 16.7.0, Linux. Site says "Cypress 13 only". Three different statements.
7. **Usage log docs.** The site says each run is logged. Failed CLI runs write nothing, MCP errors are logged, and three field names are missing from the privacy text. The opt-out honours only `1`.
8. **Positioning.** The home page now describes a developer tool. About, Product, Developers, Contact, footer, Security and Privacy still lead with the free image-to-text tool or describe retired things.

## 5. Gap register

Severity: P0 blocks adoption or makes a false statement, P1 high, P2 medium, P3 low. Each row points to the full evidence, fix and acceptance test in the named report. Staff engineers should pick up P0 first, test first.

### P0

All eight P0 gaps are fixed on main as of 2026-12-29: batch 1 (#235, core verification) and batch 2 (#236, site claims, contact page, Action example).

| ID | Gap | Report |
| --- | --- | --- |
| PO2-G1 | `read`, `verify`, `read_text`, `verify_text` crash with an uncaught exception on non-image input (0-byte file, GIF header, bad base64); CLI exits 1; over MCP the server process dies and all four tools are lost. Reproduced on 2026-12-28. **Fixed** (#235). | [po2](./reports/po2-cli-mcp.md) |
| PO1-G1 | `.not.toShowText` passes when the text is on screen but fails `minConfidence`, `minContrastRatio` or the DOM check, because the matcher passes when no failure is found. A false green on absence checks. **Fixed** (#235). | [po1](./reports/po1-sdk.md) |
| PO1-G2, PO2-G7 | Non-numeric or out-of-range thresholds (`--min-confidence abc`) become `NaN` and the check passes with exit 0. MCP validates the same values; CLI and library do not. **Fixed** (#235). | [po1](./reports/po1-sdk.md), [po2](./reports/po2-cli-mcp.md) |
| PO1-G9 | `lang` or `langPath` pointing at missing traineddata kills the Node process with an uncaught `ENOENT` and no assertion message. **Fixed** (#235). | [po1](./reports/po1-sdk.md) |
| PO5-G02 | `examples/github-actions.yml` uses `action@foundation/phase-1`, a ref that does not exist. Copying the example fails at job setup. Confirmed 2026-12-28. **Fixed** (#236). | [po5](./reports/po5-action-packaging.md) |
| PO7-GAP-01, GAP-03 | `/jpg-to-excel` promises an `.xlsx` export, table detection and handwriting support; `/jpg-to-word` promises DOCX. Neither exists. The claims are also in structured data. **Fixed** (#236). | [po7](./reports/po7-free-tools.md) |
| PO7-GAP-02 | Four guide pages say "dropzone above" or "home page upload area" and have no tool; the home page lost its upload on 2026-12-28 (PR #224). **Fixed** (#236). | [po7](./reports/po7-free-tools.md) |
| PO6-G2 | `/contact` is the old TextFromImage product and promises replies "within 2 business days" and "within 24 hours", contradicting `/security` and `SECURITY.md` (7 days). **Fixed** (#236). | [po6](./reports/po6-website.md) |

### P1

| ID | Gap | Report |
| --- | --- | --- |
| PO2-G2 | `verify_text` and `read_text` use an unbounded, unvalidated loader (no size cap, no regular-file check, lenient base64). **Fixed** (#235). | po2 |
| PO3-G1 | The provenance test corpus is entirely synthetic. No real C2PA file or real generator output has ever been run. Real-world reading is unverified. | po3 |
| PO3-G2 | InvokeAI, NovelAI, Fooocus, SwarmUI and EXIF-in-JPEG fixtures (built from memory, to be confirmed with real files) return `no_provenance_found` with no warning. The README implies wider coverage. | po3 |
| PO3-G3 | WebP, AVIF, HEIC, TIFF and GIF return `invalid` without naming the format. | po3 |
| PO5-G04 | The install section never mentions `npx playwright install`; the language data file is named two ways. | po5 |
| PO5-G05 | The release workflow does not check `server.json`, the changelog or the CLI bin against `package.json`, and has no install smoke test. MCP Registry publish is a separate manual job. | po5 |
| PO5-G01 | The Action, packaging and release have no written acceptance criteria. | po5 |
| PO1-G4, PO5-G06, PO1-G7 | The compatibility matrix is untested, and no test installs the packed tarball and imports the published paths. | po1, po5 |
| PO1-G11 | No written acceptance contract or stability promise for the core matchers and `verifyText`. | po1 |
| PO1-G8 | An oversize or invalid `region` turns a passing assertion into a confusing low-confidence failure, with raw engine noise on stderr. **Fixed** (#235). | po1 |
| PO6-G1 | `/provenance` and `/developers` never link the three schemas or `STABILITY.md`; `/schemas/` serves the home page. | po6 |
| PO6-G4 | `/about` and `/rendercheck` do not describe provenance, the CLI or MCP, and still centre the browser tool. | po6 |

### P2

| ID | Gap | Report |
| --- | --- | --- |
| PO2-G3 | Only `compare_provenance` sets `structuredContent`; schema errors are plain text. | po2 |
| PO2-G4, G5 | Usage-log documentation is wrong in four ways; opt-out accepts only `1`. | po2 |
| PO2-G6 | Error messages omit the path and mix styles. | po2 |
| PO3-G4 | `Extended XMP` and EXIF in JPEG are skipped silently. | po3 |
| PO3-G5 | `untrusted_data` entries cannot be tied to the signal they came from. | po3 |
| PO3-G6 | A1111 recognition is a two-substring test; ComfyUI JSON containing `NaN` is ignored. | po3 |
| PO4-G1 | The folder report has no library surface or exported type. | po4 |
| PO4-G2 | Schemas check shape only; an inconsistent comparison validates. | po4 |
| PO4-G3 | A failed comparison is not machine readable on the CLI and loses `side` on MCP. | po4 |
| PO4-G4 | `STABILITY.md` promises that no test enforces (types, Breaking heading, schema evolution). | po4 |
| PO4-G5 | The folder gate ignores unusable pairs and unmatched files, so a pipeline that corrupts outputs can exit 0. | po4 |
| PO5-G03, PO4-G7 | Package README links to the old repository name and a test enforces the stale URL. | po5, po4 |
| PO5-G07, G08 | Action inputs undocumented; a wrong `report-dir` prints "No failing assertions."; no `CLI.md` or `MCP.md` (issues #208, #209). | po5 |
| PO1-G3, G5, G6 | No negative form in Cypress; Cypress locale commands and retry path untested; site and README disagree on tested Cypress versions. | po1 |
| PO6-G3 | Unknown URLs return 200 with the home page and `index,follow`. | po6 |
| PO6-G5, G6 | Developers "Product State" stops at 0.6.0 and shows a retired hosted API; claims the package does not back ("any E2E tool", "RTL layout", "Verify PDFs"). | po6 |
| PO7-GAP-05 to GAP-11 | Breadcrumbs to a non-page; misleading freshness dates; repeating challenges; contradictory Labs wording; no SDK call to action on tool pages; positioning contradictions in footer, Security and Privacy; two duplicate OCR UIs. | po7 |

### P3

PO1-G10 and G12 (message casing, `exact` wording), PO2-G8 to G10, PO3-G7 to G10, PO4-G6 and G8 to G11, PO5-G09 to G11, PO6-G7 to G14, PO7-GAP-04, GAP-12 to GAP-16. See the reports.

## 6. Market context and what it implies

- **Niche.** A free, offline, baseline-free, text-first assertion with MCP access has no direct match in the studied tools. Hosted visual-testing tools (Percy, Chromatic, Argos, Applitools) do baseline pixel diffing and charge for it; Playwright's built-in assertions read the accessibility tree. The closest feature, Applitools Contrast Advisor, is paid and cloud-based. ([ba1](./reports/ba1-ui-verification.md))
- **Provenance.** C2PA tooling is mature but built for creation and validation. No studied tool offered a diff mode or a CI gate (one fetch failed, so this is marked unverified). Strongest persona: CI and asset-pipeline regression testing for media, CMS and design-system teams. ([ba2](./reports/ba2-provenance-ecosystem.md))
- **Agents.** The official MCP Registry is a precondition, not a discovery channel. Tool-description injection and OCR output as an injection vector are the main security risks to design for. ([ba3](./reports/ba3-mcp-agents.md))
- **Traffic.** Demand evidence exists for the developer queries, but none can be measured without Search Console data. The converter pages' traffic value is unknown. ([ba4](./reports/ba4-niche-traffic.md))
- **Claims to avoid.** "Detects AI", "verifies authenticity", compliance statements, unbenchmarked accuracy numbers.
- **Adoption barriers.** OCR accuracy and flakiness, speed, one maintainer and no customers, and free "good enough" substitutes.

## 7. Open product decisions

To be settled by the product owners once the QA, design and synthesis rounds are in.

1. **Converter and free-tool pages:** keep, demote, redirect or remove, per page. Precondition: Search Console data for the seven converter URLs. Independent of the decision, the false-claim fixes (PO7-GAP-01 to GAP-03) are bugs.
2. **Where to enhance:** candidates from the studies include an OCR accuracy benchmark with a published method, DOM-versus-OCR clipping reports, an optional signature-validation passthrough, a SARIF or annotation output for the Action, batch diff improvements, WebP support, an injection-safe OCR output envelope for agents, and per-client MCP install docs.
3. **What to add to the 1.0 criteria** ([draft PR #227](https://github.com/ParthibanRajasekaran/rendercheck/pull/227)): stability promises for matchers and `verify`, a tested compatibility matrix, stated OCR limits, adoption evidence recorded with permission.
4. **Where acceptance criteria should be written next:** matchers, Action, packaging and release, free tools that survive.

## 8. Method and limits

- Seven product owners each took a slice, read the specs, READMEs, source and tests, and ran the shipped CLI on small files where cheap. None ran the full vitest suite; some read test names only for the heavy cases (64 MiB files, decompression bombs).
- Four business analysts used web research without paid keyword data. They mark unverified claims and give no traffic numbers.
- Items checked by the director on 2026-12-28: the Action ref does not exist; `read` crashes on a 0-byte file and on a GIF header.
- Not yet verified by anyone: the published 0.9.1 tarball contents, real C2PA files, and the live behaviour of the browser tools with unusual inputs. QA is covering the last two.

## 9. Exploratory QA

Five QA architects tried to break the shipped product, each in a private copy, and reproduced every defect at least twice except where noted. The full reports with steps, inputs and scripts are held privately by the maintainer (not committed), because several describe ways to hang or crash a local tool and some touch the release process. This section lists what to fix, without payloads. Severity is the tester's. IDs match the private reports, so an engineer can be handed the matching report for any item.

Totals from the five testers: 0 critical, 6 high (5 distinct, one found by two testers), 27 medium and 29 low, 62 reported in all.

**Verified clean**: the published 0.9.1 tarball is byte-identical to a fresh build of its tag with a matching attestation; no secrets in the tarball or 200 commits; live headers match `vercel.json`; the 21-fixture benchmark reproduces exactly; about 900,000 fuzzed provenance mutations produced no crash or hang; no third-party requests or CSP violations on any site route; the image tools handled odd inputs cleanly.

### High

| ID | Defect |
| --- | --- |
| QA1-01, QA2-01 **Fixed** (#235). | Output over 64 KiB is cut off when stdout is a pipe, exit code 0, so `--json` output is invalid JSON in CI. Found independently by two testers. Cause: `process.exit` before the pipe drains. Reproduced on macOS only. |
| QA2-02 **Fixed** (#235). | `--region` larger than the image crashes with an uncaught worker exception, exit 1; over MCP it kills the server. |
| QA2-03 **Fixed** (#235). | A valid MCP data URL with a parameter (`data:image/png;charset=utf-8;base64,...`) is mis-decoded and kills the server. |
| QA3-01 **Fixed** (#235). | `.not.toShowText` on a removed, hidden or zero-size element never passes: it hangs until the test timeout. |
| QA4-02 | `/verify-debt-score` answer buttons are white text on a white card in light mode, so invisible. |

### Medium

| ID | Defect |
| --- | --- |
| QA5-01 | Amount matching is by substring: `1.234,50 €` passes on `11.234,50 €`, `$14.00` on `$14.001`. A false green on a money check. |
| QA5-02 | `minContrastRatio` under-reports contrast and fails AA-compliant text. |
| QA5-03 | Correct text fails LOW_CONFIDENCE when icons or CJK glyphs share its line. |
| QA5-06 | With `moduleResolution: node`, three subpath imports fail TS2307; under node16 ESM the types are typed as CJS. |
| QA5-07 | ₹ is misread and ₩ is read as ¥, so a wrong yen sign can pass. |
| QA3-02 | Locator DOM check gives a false DOM_MISMATCH for input values, shadow DOM, `::before`, iframes and canvas. |
| QA3-03 | Cypress `matchText` freezes the DOM text once, so late-rendering text fails every retry. |
| QA3-04, QA2-10 **Fixed** (#235). | Truncated or corrupt PNG or JPEG makes the CLI die with a stack trace and exit 1. Same crash class as PO2-G1, more triggers. |
| QA3-05 | A mismatching 16,000-character text takes 32 s and 2.5 GB, because failure analysis is quadratic. |
| QA3-06 | Text normalisation misses Unicode canonical forms, soft hyphens and zero-width characters. |
| QA3-08 | Stale failure records survive a fix and keep producing PR annotations (self-hosted runners and local runs). |
| QA2-04, QA2-05 | `init` run twice deletes user content after an orphan marker, and rewrites malformed `mcpServers` values into index keys. Destroys user files. |
| QA2-08, QA2-09 **Fixed** (#235). | Invalid regions give false FAIL or silent success; empty and hex numeric options pass. |
| QA1-02, QA1-03 | Damaged compressed chunks bypass the inflate budget (about 10 GiB of inflation from a 52 MiB file); the signal list is unbounded (a 60 MiB file gives a 130 MB report and about 1 GB RSS). |
| QA1-04 | CDATA around an XMP source type hides an AI claim with no warning. |
| QA4-01, QA4-03 | Radar chart labels are clipped; step numbers are white on white in dark mode on two converter pages. |
| QA4-05, QA5-13, PO6-G3 | Unknown URLs return 200, the home title and `index, follow`; the client 404 view has a canonical pointing at a non-page. |
| Security-tagged | Several items concern the release and deploy process, the MCP server's handling of hostile input, and the privacy of the redaction tool. They are held privately with the maintainer until fixed, and are not described here. |

### Low, grouped

the Redact tool misses some secret key formats although the page promises "API keys and tokens" (QA4-06, privacy, tagged security); hidden variation-selector characters pass the sanitiser (QA1-05); OCR text returned by `read_text` and `verify_text` has no untrusted-data marking (QA2-13); `annotate.mjs` escaping gaps (QA3-09 to QA3-11); the `interest-cohort` console warning; duplicate skip links; grammar ("Read 1 lines"); mobile menu focus loop and scroll lock; flags silently ignored; usage log file permissions; 3.76 MB of the 6.2 MB package is a file nothing loads; bundled MIT code without notices; accented Latin dropped; a phrase spanning two unrelated lines matches; benchmark docs drifted from a current run; CI guards that cannot fail.

Not tested by anyone: Node 18, Linux, Windows, a registry install on a clean machine.

### Disclosure

During testing, one agent briefly wrote about 100 path-free lines to the maintainer's real `~/.rendercheck/usage.jsonl` before setting the opt-out. The lines contain no paths or text.

## 10. Design and experience

Three design consultants each studied 15 to 20 reference sites, measured our own, and built small self-contained prototypes. Reports: [d1](./reports/d1-visual-3d-hero.md), [d2](./reports/d2-ux-transitions.md), [d3](./reports/d3-docs-trust-craft.md). Their shared diagnosis: the site reads as generic because of system fonts, a flat cold palette with no elevation, repeated window chrome, three different docs layouts, unhighlighted code, a bare loading page between routes, and a single generic social image.

**Recommended direction.** Premium comes from craft first and effects second. No WebGL (roughly 100 KB or more of gzip plus GPU cost, and it shows no real mechanism).

| Priority | Change | Source |
| --- | --- | --- |
| P0 | Identity pass: self-hosted Geist and Geist Mono (OFL-1.1, about 53 KB), a warmer neutral, contact-shadow elevation, window chrome removed, hero resting state fixed | d1, d3 |
| P0 | One shared docs layout with side nav, on-page contents, previous and next, edit-on-GitHub, and local search from a build-time index | d3 |
| P0 | Code blocks: AA-checked syntax theme, terminal frame with exit-code footer, diff component; wrap long report lines | d3 |
| P1 | Route View Transitions (120 ms out, 200 ms in), prefetch on hover, a delayed loading fallback, reduced-motion block | d2 |
| P1 | Install flow: package-manager tabs, copy feedback, a "verify it works" step, and what to do next | d2 |
| P1 | Layered 3D read of the scan demo in CSS: pixels, words read, verdict, settling flat | d1 |
| P2 | Provenance strip driven by real `provenance diff` fixtures: survived, changed, lost | d1 |
| P2 | One shared Security and limits component; per-route Open Graph images generated at build time | d3 |
| P2 | CLI output design: aligned reports, verdict first, colour only on a TTY, errors with a next step | d3 |

Spec changes required: the design-system spec must allow contact shadows and scroll-linked scenes. Open questions from the consultants are in each report.

## 11. Synthesis for the product owners

What to do with the existing features, given everything above. These are recommendations to be decided, not decisions.

**Fix before adding anything (stabilise).** The matchers, `verify` and `read` are the core, and they have the most false greens and crashes: substring amount matching, `.not` semantics, threshold validation, one shared validated image loader, region handling, pipe truncation. A tool whose job is to catch wrong text cannot ship false greens. Write the missing acceptance spec for the matchers first.

**Enhance (high value, fits the niche).** A published OCR accuracy method and benchmark; DOM-versus-OCR clipping reports; the Action's annotations with documented inputs; naming the format and warning on unrecognised text chunks in the provenance reader; WebP support; a strict gate for folder diffs; an untrusted-data envelope for OCR text returned to agents; per-client MCP install docs.

**Add (only after stabilising).** Optional signature-validation passthrough; SARIF output; real C2PA and generator samples in the corpus; a CLI.md and MCP.md reference (issues #208, #209).

**Remove or reduce.** Candidate: the converter and guide pages, in this order of confidence: the two with false claims (fix or noindex now), the four dead-end guides (point to the real tool or redirect), then the duplicate OCR UIs. Keep `/image-to-text` for as long as the Security page's verification steps point at it. Keep Redact, the debt score and the bug gallery as developer-adjacent tools, with the Redact fix first. Decision needs Search Console data.

**Governance and repository settings.** A short list of settings and workflow hardening items is held privately with the security findings and will be applied by the maintainer.
