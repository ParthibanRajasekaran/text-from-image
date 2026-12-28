# Product requirements: RenderCheck

Status: draft 1, 2026-12-28. Source: seven product owner assessments of every shipped feature against its written acceptance criteria, and four market studies. Exploratory QA and design studies are in progress and will be added to this document as sections 9 and 10.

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

| ID | Gap | Report |
| --- | --- | --- |
| PO2-G1 | `read`, `verify`, `read_text`, `verify_text` crash with an uncaught exception on non-image input (0-byte file, GIF header, bad base64); CLI exits 1; over MCP the server process dies and all four tools are lost. Reproduced on 2026-12-28. | [po2](./reports/po2-cli-mcp.md) |
| PO1-G1 | `.not.toShowText` passes when the text is on screen but fails `minConfidence`, `minContrastRatio` or the DOM check, because the matcher passes when no failure is found. A false green on absence checks. | [po1](./reports/po1-sdk.md) |
| PO1-G2, PO2-G7 | Non-numeric or out-of-range thresholds (`--min-confidence abc`) become `NaN` and the check passes with exit 0. MCP validates the same values; CLI and library do not. | [po1](./reports/po1-sdk.md), [po2](./reports/po2-cli-mcp.md) |
| PO1-G9 | `lang` or `langPath` pointing at missing traineddata kills the Node process with an uncaught `ENOENT` and no assertion message. | [po1](./reports/po1-sdk.md) |
| PO5-G02 | `examples/github-actions.yml` uses `action@foundation/phase-1`, a ref that does not exist. Copying the example fails at job setup. Confirmed 2026-12-28. | [po5](./reports/po5-action-packaging.md) |
| PO7-GAP-01, GAP-03 | `/jpg-to-excel` promises an `.xlsx` export, table detection and handwriting support; `/jpg-to-word` promises DOCX. Neither exists. The claims are also in structured data. | [po7](./reports/po7-free-tools.md) |
| PO7-GAP-02 | Four guide pages say "dropzone above" or "home page upload area" and have no tool; the home page lost its upload on 2026-12-28 (PR #224). | [po7](./reports/po7-free-tools.md) |
| PO6-G2 | `/contact` is the old TextFromImage product and promises replies "within 2 business days" and "within 24 hours", contradicting `/security` and `SECURITY.md` (7 days). | [po6](./reports/po6-website.md) |

### P1

| ID | Gap | Report |
| --- | --- | --- |
| PO2-G2 | `verify_text` and `read_text` use an unbounded, unvalidated loader (no size cap, no regular-file check, lenient base64). | po2 |
| PO3-G1 | The provenance test corpus is entirely synthetic. No real C2PA file or real generator output has ever been run. Real-world reading is unverified. | po3 |
| PO3-G2 | InvokeAI, NovelAI, Fooocus, SwarmUI and EXIF-in-JPEG fixtures (built from memory, to be confirmed with real files) return `no_provenance_found` with no warning. The README implies wider coverage. | po3 |
| PO3-G3 | WebP, AVIF, HEIC, TIFF and GIF return `invalid` without naming the format. | po3 |
| PO5-G04 | The install section never mentions `npx playwright install`; the language data file is named two ways. | po5 |
| PO5-G05 | The release workflow does not check `server.json`, the changelog or the CLI bin against `package.json`, and has no install smoke test. MCP Registry publish is a separate manual job. | po5 |
| PO5-G01 | The Action, packaging and release have no written acceptance criteria. | po5 |
| PO1-G4, PO5-G06, PO1-G7 | The compatibility matrix is untested, and no test installs the packed tarball and imports the published paths. | po1, po5 |
| PO1-G11 | No written acceptance contract or stability promise for the core matchers and `verifyText`. | po1 |
| PO1-G8 | An oversize or invalid `region` turns a passing assertion into a confusing low-confidence failure, with raw engine noise on stderr. | po1 |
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

In progress. Defects with steps to reproduce will be appended here, with the same IDs used in the engineers' issues.

## 10. Design and experience

In progress. Three design consultants are studying award-level references (3D, WebGL, scroll and page transitions) and our current surfaces; recommendations will be added here and reconciled with the site's performance, privacy and accessibility rules.
