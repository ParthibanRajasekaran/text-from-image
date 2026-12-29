# PO review, slice po6-website (product pages of getrendercheck.com)

Scope: home, /rendercheck, /developers, /provenance, /changelog, /playwright-ocr-testing, /cypress-ocr-testing, /what-is-verification-debt, /security, /privacy-policy, /terms, /about, /contact, header, footer, sitemap, llms.txt, structured data.
Evidence: repo clone at `.../scratchpad/fix` (main, 7a4481e), live GET of every page (saved in `.../review/po/live/`), npm registry (read-only GET). Package: @rendercheck/sdk 0.9.1 (npm `latest` = 0.9.1, published 2026-12-27, SLSA provenance attestation present). Live `llms.txt` and `sitemap.xml` are byte-identical to `public/`. `npm run check:copy` passes (no em dash, no banned claim).
Not measured (read-only, no browser run): CLS, 44 px targets, focus obscuring, 375 px overflow, contrast, live-region behaviour. Marked Unverifiable below; `e2e/quality.spec.ts` (axe) and `src/test/*.spec.tsx` exist but were not run.

## 1. Features, criteria, status

Counts: Met 22, Partly met 9, Not met 3, Unverifiable 4.

### A. site-structure

| # | Criterion (quote) | Status | Evidence |
|---|---|---|---|
| A1 | "The header SHALL contain Product, Provenance, Docs, Changelog, Resources, GitHub and the install control, in that order, and SHALL NOT contain Access, SDK or Labs" | Met | Live header order matches; `components/shell/Header.tsx:19-33`. Labs only inside Resources, as the spec allows. |
| A2 | "Resources SHALL list Playwright, Cypress, Verification debt and Labs. Mobile menu same" | Met (source) | `Header.tsx:28-33`, mobile list `Header.tsx:192-194`. Menu is not in the static HTML, so not seen live. |
| A3 | Footer columns Product, Docs, Trust, Project with listed links | Met | `Footer.tsx:19-60`; live footer matches. Extras (Image to Text, npm, Evidence and research) are allowed. |
| A4 | "The footer SHALL NOT link to a personal social profile" | Met for footer | Footer has none. But About, Contact and the sitewide JSON-LD `Person.sameAs` link LinkedIn (see G9). |
| A5 | "Support names GitHub issues and promises no response time" | Met in footer, contradicted elsewhere | Footer: "best effort, through GitHub issues, with no fixed reply time". Contact says "within 2 business days" and "within 24 hours" (G2). |
| A6 | "/access SHALL redirect to the install section of /developers ... with a visible notice and link" | Partly met | Live `/access` is a notice page (200, noindex, canonical to /developers) with a button to `/developers#install`. Not a redirect, but `Access.tsx:12-15` states the reason (static host). Its second button says "Try the browser tool" and links to home, which the home page no longer offers (G10). |
| A7 | "/rendercheck SHALL be an overview that links to /developers ... and SHALL NOT repeat install and API reference" | Partly met | No install block or API reference, links to /developers. But it still centres a browser OCR upload tool and never mentions provenance, CLI or MCP (G4). |
| A8 | "The sitemap SHALL list only live, indexable routes" | Met | 25 URLs; /access and /case-studies absent; all return 200. Weak: no `lastmod`, `changefreq weekly` on legal pages, and it lists legacy tool pages (G11). |
| A9 | /case-studies noindex, not in sitemap or nav, names no third party | Met | Live robots `noindex, follow`; text "No case studies yet". Linked from the home page ("Get in touch about a case study" goes to /contact, not here). |
| A10 | Changelog lists newest entries of the package changelog and says it is the source of truth; no roadmap, no retired name | Met | Live newest entry 0.9.1 (2026-12-27) equals `packages/rendercheck/CHANGELOG.md`; text says source of truth; no old package name. |
| A11 | "Home title, description, social descriptions and structured data ... describe the same product as the hero" | Partly met | Title, description, WebSite description all name both products. The sitewide `SoftwareApplication` JSON-LD describes only OCR assertions (G7). |
| A12 | "SHALL NOT state a certification, an SLA, an uptime figure ... scan for SOC, ISO, HIPAA, SLA, uptime and trusted by: none found" | Partly met | Intent met (`check:copy` passes). Literal scan: `/security` contains "SOC 2 or ISO 27001" in a disclaimer sentence (security.txt line 35). |

### B. site-home-positioning

| # | Criterion | Status | Evidence |
|---|---|---|---|
| B1 | Hero names both products; shows failing assertion (expected/read, labelled synthetic) and a provenance report with `outcome: ai_claim_in_metadata`, `conclusive: false`, same as Provenance page | Met | Live home; both `HeroStage.tsx:4` and `pages/Provenance.tsx:13` import `src/content/provenance-samples.json`; package test `__tests__/provenance/site-samples.spec.ts` regenerates it. Provenance text on both pages is identical. |
| B2 | Exactly two CTAs, "Read the docs" and "Try the CLI" with exact `npx @rendercheck/sdk provenance photo.png`; header keeps install control; no browser OCR CTA | Met | Live hero. No upload control, no `ocr-tool` anchor on home. |
| B3 | Built for pipelines: `--fail-on`, three exit codes, MCP server, schemas, stability policy; links to /developers and /provenance; facts match package | Met | Live section. Flags, tool names (`verify_text`, `read_text`, `check_provenance`, `compare_provenance`) and schema file names exist in `packages/rendercheck` (`src/mcp/*`, `schemas/`). Exit codes match README lines 317-341. |
| B4 | Proof section: only checkable facts, each linked; signed attestations, MIT, schemas, no network calls plus local usage log; no logos or counts | Met | npm 0.9.1 `dist.attestations` present; `release-rendercheck.yml:51` `npm publish --access public --provenance`. Usage log wording on home matches `src/cli/usage.ts:25-28`. |
| B5 | "What it will not claim" strip with all six limits and a link | Met | Live "Honest limits" block lists all six and links to /provenance. |
| B6 | No "never leave the browser", "bytes uploaded", "trusted by", "customers", or image-is-detected/verified/authentic wording | Met | Scanned live text. "real run" on home refers to a run, not an image. |
| B7 | "Home copy stays honest ... no em dash, only released SDK behaviour" | Met | `npm run check:copy` passes; no em dash in any scanned page. |

### C. provenance-site-page

| # | Criterion | Status | Evidence |
|---|---|---|---|
| C1 | One h1, title, description mentioning metadata, canonical, TechArticle JSON-LD | Met | Live: 1 h1, canonical `https://getrendercheck.com/provenance`, TechArticle with headline and author. |
| C2 | Linked from header, footer, home, Developers, sitemap, llms.txt | Met | All six verified (Developers links "Provenance: read and compare"). |
| C3 | Sections in order: answers, quickstart, sample output, embedded, trust, limits | Met | Anchors `#answers #quickstart #output #embedded #trust #limits`. |
| C4 | Quickstart shows read, diff, MCP config naming both tools, library import; all exist | Met | CLI `--json`, `--fail-on lost` exist (`src/cli/args.ts`); `./provenance` export in `package.json:71`; `checkProvenance` exists. Library snippet passes a Buffer, which the package accepts. |
| C5 | Sample output from a data file, package test fails on difference | Met | `src/content/provenance-samples.json` + `site-samples.spec.ts`. |
| C6 | Embedded section: exit codes (0, 2, 1 only with gate), JSON top-level fields incl. `report_version`, four outcomes, four headlines, four MCP tools, library export | Met | Live text states each. It says `--fail-on` values "lost or changed" but not that `changed` also fires on `lost` (README line 328). Minor. |
| C7 | Limits: metadata only, no signature validation, no pixels, offline, never "not AI", `conclusive` false, numeric limits 64 MiB, 1 MiB, 10,000 chunks, folder 10,000 files and 32 levels | Met | Constants in `src/provenance/limits.ts:10-40` match. |
| C8 | No unbacked claim words, no em dash | Met | Scanned; hits are only tool output ("original only") and the footer ("best effort"). |
| C9 | Accessible and fast (one main, named scrollable code, 44 px copy), lazy route | Unverifiable (a11y), Met (lazy) | `router.tsx` uses `lazyRoute`; one `<main>` live. Sizes not measured. |
| C10 | Page is "for integrators", and 0.9.0 added schemas and a stability policy | Not met | The page never links to the schema files, `STABILITY.md` or the changelog, and says "published JSON Schema under /schemas" as plain text. `https://getrendercheck.com/schemas/` returns the home shell (200, canonical home), not an index (G1). |

### D. site-quality

| # | Criterion | Status | Evidence |
|---|---|---|---|
| D1 | One `main` on every page | Met | Every fetched page has 1 `<main>`, 1 h1 (also the unknown-route response has 0, see G3). |
| D2 | Targets, focus, copy announcements, layout stability, no overflow, contrast | Unverifiable | Not measurable read-only. Tests exist (`e2e/quality.spec.ts`, `src/test/*.spec.tsx`). |
| D3 | Provenance and Developers JSON-LD include headline and author | Met | Both TechArticle blocks have headline and author. |
| D4 | Declared fonts used, code font preloaded | Unverifiable | Not inspected. |

### E. site-design-system

| # | Criterion | Status | Evidence |
|---|---|---|---|
| E1 | Provenance and Developers open with PageHero (eyebrow, one h1, lead, at most two actions) | Met | Live: Developers has eyebrow, h1, lead, "Install" and "Reference". |
| E2 | Version shown comes from the build-time module and equals the package version | Met | `src/version.ts` header comment; live shows v0.9.1 on Provenance and Developers. |
| E3 | Three SVG diagrams on /provenance, each with title, description and text alternative; labels only real behaviour | Met | Three diagrams live with captions; labels (`checkProvenance`, sanitiser, `untrusted_data`, exit 0/1/2) exist in code. |
| E4 | Output colouring never decides a verdict; no looping animation | Unverifiable | Not run; `utils/outputTokenizer.ts` + spec exist. |

### F. Other pages (no spec; checked against README, package and each other)

| # | Claim | Status | Evidence |
|---|---|---|---|
| F1 | Playwright page: `toShowText`, `toShowCurrency`, `toShowDate`, `region`, `fullPage`, Node 18+, Playwright 1.40+ | Met | `src/playwright/index.ts:2-21`; peer ranges in package. |
| F2 | Cypress page: `cy.matchText`, `matchCurrency`, `matchDate`, plugin `registerRenderCheck` | Met | `src/cypress/index.ts:95-104`. |
| F3 | Cypress "Tested in Cypress 13.17 only; other versions untested" | Partly met | Contradicted by CHANGELOG 0.9.0: "Maintainer CI includes Cypress 16.7.0" (G8). |
| F4 | /rendercheck: "Works with Playwright, Cypress, and any E2E tool" (meta description) and Developers lead "any E2E testing framework" | Partly met | Only Playwright and Cypress matchers ship. The CLI `verify` and `verifyText` take any screenshot, so "any" is true only via the CLI, which neither sentence says (G6). |
| F5 | /rendercheck use case: "locale-specific formatting ... and RTL layout" | Partly met | Package is English only out of the box (README line 485, Developers FAQ). RTL needs other traineddata. Not stated beside the claim (G6). |
| F6 | /rendercheck use case: "Generated Documents: Verify PDFs, invoices" | Unverifiable | `verifyText` takes PNG or JPEG only (Developers page). No PDF path in package. No test or doc. |
| F7 | Developers: "Hosted API: Retired" card | Met but stale | True, and clearly labelled, but it is a retired product shown as a status card (G5). |
| F8 | Security page: headers, limits, usage-log text | Met | `vercel.json` CSP, STS, XFO, nosniff, Permissions-Policy (camera, microphone, geolocation, payment), COOP match the page. Limits (64 MiB, 1 MiB, 10,000, 32 MiB inflated) match `limits.ts`. |
| F9 | Security page `npm audit` "checked 11 October 2026" | Partly met | Dated 11 Oct; current release is 27 Dec. Page is honest but stale (G12). |
| F10 | Privacy and Terms scope | Partly met | Describe "the free image-to-text and redact tools" and SDK; say nothing about provenance output or its "prohibited uses" notice (G13). |
| F11 | Contact page content | Not met | Old brand and old promises (G2). |
| F12 | About page reflects the niche | Not met | No mention of image provenance anywhere on /about; CTA "Try Image to Text" (G4). |
| F13 | llms.txt matches current product and version | Partly met | Provenance link says "version 0.8.0" (live is 0.9.1) and summary line omits provenance (G6b). |
| F14 | what-is-verification-debt claims | Met | States "not a measured rate", "written examples, not a count of real incidents". Labs page says "real-world patterns" for the same gallery (G14). |
| F15 | Unknown URL returns 404 | Not met | `/this-is-not-a-page` and `/api` return HTTP 200 with the home page HTML, home canonical and `index, follow` (G3). |

## 2. Consistency across surfaces

- Version: Provenance and Developers show v0.9.1 from the build module (good). `llms.txt` pins "version 0.8.0" by hand. `/security` and Developers pin "0.6.0 and later", "0.7.0 and later" (accurate as "since" statements, not stale).
- Positioning: Home, header, Provenance, Changelog and the title are on the new niche. About, Contact, /rendercheck, Developers "Product State", Terms, Privacy and the footer "Image to Text" still lead with the browser OCR tool. A visitor moving from home to About meets a different product.
- Names: "TextFromImage" survives on /contact (title, description, JSON-LD name, privacy note) and in JSON-LD author of the legacy tool pages. The retired package `@freetextfromimage/rendercheck` appears only in `llms.txt` as history (acceptable and useful). No page tells the user to install it.
- Exit codes: Home, Provenance, Developers, README, STABILITY agree on 0/1/2. Developers shows `verify` exit 0/1/2 and `provenance` exit 0 only, which is correct for each command.
- Response-time promises: Footer "no fixed reply time"; Security "no response-time guarantee"; SECURITY.md "acknowledgement within 7 days"; Contact "2 business days" and "24 hours". Four statements, three different answers.
- Privacy claim wording: Footer on every page says "Images are read in your browser and never uploaded". True for the browser tools, but on Provenance, Developers, Playwright and Cypress pages the product is a CLI and library, so the line is off-topic and can read as the product's scope.
- Usage log: stated identically on home, Developers FAQ, Security, Provenance, llms.txt (path, opt-out env var). `RENDERCHECK_USAGE_FILE` exists in code (`usage.ts:25`) and is on Developers only. Good.
- "Nothing written to your project": Developers FAQ says so; package README line 488 notes failure records as an opt-in exception. Not stated on the site.
- Schemas and stability: linked from home, llms.txt, README. Not linked from Provenance, Developers, Security, About. The home link to STABILITY.md uses `/tree/main/.../STABILITY.md`; GitHub redirects to `/blob/` (checked, 200) but `llms.txt` uses `/blob/`.
- Nav: header and footer consistent with spec. Footer Docs column has Playwright and Cypress; header has them under Resources; fine.

## 3. Gaps

### G1 (high) Integrators cannot reach the schemas or the stability policy from the pages written for them
- Missing: `/provenance` ("Built to be embedded") and `/developers` do not link to the three schema files or `STABILITY.md`. Provenance says "a published JSON Schema under /schemas" as unlinked text, and `https://getrendercheck.com/schemas/` returns the home shell (200, canonical `/`).
- Evidence: link lists of live `provenance.html` and `developers.html` (no schema or STABILITY href); `curl /schemas/` gives title "RenderCheck: check what AI ships".
- Impact: the 0.9.0 release added schemas and a policy precisely for pipeline builders; the one page for them does not point to either, and the nearest guessable URL shows the marketing home page.
- Fix: in `pages/Provenance.tsx` embedded section, link each file `https://getrendercheck.com/schemas/<file>` and `STABILITY.md` (blob URL), and link "changelog". Add the same two links to `pages/Developers.tsx` "For AI agents". Either add a static `public/schemas/index.html` listing the three files or remove the bare "/schemas" text. Acceptance: a test in `src/test/provenancePage.spec.tsx` asserts hrefs to all three schema URLs and STABILITY.md, and a check that each schema URL returns `application/json`.

### G2 (high) Contact page is the old product, with promises that contradict the rest of the site
- Missing: Title "Contact TextFromImage: Bug Reports & Feature Requests"; description "We usually reply within 2 business days"; body "TextFromImage processes images entirely in your browser"; "We prioritize these [privacy and DMCA] within 24 hours"; "Back to OCR Tool" link; a gmail address as the channel for security reports; JSON-LD `name: 'Contact TextFromImage'`.
- Evidence: `pages/Contact.tsx:20,22,38,42,104,111,243`; live `/contact`. Contradicts footer "no fixed reply time", `/security` "no response-time guarantee", SECURITY.md "within 7 days", and spec `site-structure` Support scenario.
- Impact: the retired brand and two unbacked response promises appear on a Trust-column page; a security reporter sees a different SLA to the one SECURITY.md states.
- Fix: rewrite `pages/Contact.tsx` for RenderCheck; remove both time promises (or state SECURITY.md's 7-day acknowledgement for security only and cite it); replace "Back to OCR Tool" with "Back to docs"; rename JSON-LD. Acceptance: `grep -ri "TextFromImage\|business days\|24 hours" pages/Contact.tsx` is empty; add a unit test that Contact text contains no "reply within".

### G3 (medium) Unknown URLs return HTTP 200 with the home page, indexable
- Evidence: `curl -w %{http_code} /this-is-not-a-page` gives 200; the HTML has the home title, home canonical, `robots: index, follow`, 0 h1 and 0 main. `/api` and `/schemas/` behave the same. Cause: `vercel.json` rewrite `/(.*)` to `/_shell.html`; the in-app `NotFound` page only appears after JS.
- Impact: soft 404s for every mistyped or retired URL (for example old hosted-API paths); crawlers and link checkers cannot tell a dead link. Also breaks the claim "sitemap lists only live routes" as a testable fact.
- Fix: serve `/_shell.html` with status 404 for non-prerendered paths (`vercel.json` rewrite plus a `404.html` that carries `noindex`), or have `scripts/prerender.mjs` emit `404.html` with `<meta name="robots" content="noindex">` and remove the catch-all rewrite for paths not in ROUTES. Acceptance: Playwright test requests `/nope` and expects status 404 and `noindex`.

### G4 (high) About and /rendercheck do not describe the shipped product (provenance, CLI, MCP, 0.6 to 0.9)
- Missing: `/about` text has no mention of image provenance, schemas or the stability policy, and its CTA is "Try Image to Text"; its meta description says "OCR stays local in your browser and your test process". `/rendercheck` (the Product nav target) has a browser drop zone as its main block and no link to /provenance, no CLI, no MCP; JSON-LD there is a second, stale `SoftwareApplication` ("OCR-based verification for AI-generated UI", `operatingSystem: Any`).
- Evidence: live `about.txt`, `rendercheck.txt`; `pages/RenderCheck.tsx:27`; two JSON-LD blocks on `/rendercheck`.
- Impact: "Product" in the header leads to a page that sells only half the product; the author page, the page a buyer reads for trust, omits one of the two proofs on the home hero.
- Fix: `pages/RenderCheck.tsx`: add a "Read what a file claims" section linking /provenance, a "CLI and MCP" section linking /developers#for-ai-agents; move the upload tool below the fold or to a Labs page; drop the page-level JSON-LD in favour of the sitewide one. `pages/About.tsx`: add a provenance bullet under "What you can check" and "Why RenderCheck"; change CTA to "Try the CLI". Acceptance: a test that `/rendercheck` and `/about` text contain "provenance" and link `/provenance`, and that `/rendercheck` has exactly one `SoftwareApplication` JSON-LD.

### G5 (medium) Developers "Product State" is out of date and still pitches the browser tool
- Missing: Cards say "CLI and MCP server: Available in 0.6.0, Command line (verify, read), an MCP server and init", with no provenance (0.7.0), diff (0.8.0), schemas or STABILITY (0.9.0). It also keeps a "Browser OCR: Live ... Extract text from images" card, a "Hosted API: Retired" card, and a closing CTA "Try Browser OCR". "On this page" has no provenance entry.
- Evidence: `pages/Developers.tsx:233-237`, live `developers.txt`.
- Impact: the docs page for an SDK at 0.9.1 leads with state that stops at 0.6.0; the retired hosted API is still given a card.
- Fix: replace the card text with the current surfaces; move "Hosted API: Retired" to the FAQ line that already says "no hosted API" (`Developers.tsx:438`); change the last CTA to "Read the provenance docs"; add "Provenance" to the on-page nav. Acceptance: Developers text contains "check_provenance" in the state section and no "Hosted API" heading.

### G6 (medium) Claims on /rendercheck and Developers that the package does not back as worded
- (a) "Works with Playwright, Cypress, and any E2E tool" (`RenderCheck.tsx:27`) and "any E2E testing framework" (`Developers.tsx:193`): only two matchers ship; others must use `verify` or `verifyText` on a screenshot. (b) "RTL layout" and "translated text" (`RenderCheck.tsx:119`) while only English data ships. (c) "Verify PDFs, invoices" (`RenderCheck.tsx:133`): inputs are PNG or JPEG only; no PDF path or test.
- Fix: reword (a) to "Playwright and Cypress matchers, and a command line for any screenshot"; (b) add "other languages need traineddata via `langPath`" or remove RTL; (c) remove or replace with "a screenshot of a generated document". Acceptance: add the phrases `any E2E`, `RTL layout`, `Verify PDFs` to a negative list in `scripts/check-claims.mjs`.
- G6b (low) `public/llms.txt`: provenance line says "version 0.8.0" and the opening summary says only "local OCR toolkit for UI testing". Fix: drop the hand-typed version (or generate from `src/version.ts` in `scripts/build-sitemap.mjs`) and name provenance in the first paragraph. Acceptance: a test comparing any "version X" in `llms.txt` with `packages/rendercheck/package.json`.

### G7 (low) Sitewide structured data omits provenance
- Evidence: the `SoftwareApplication` block repeated on every page says "Assertions for Playwright and Cypress that read the rendered screen with OCR ... No API key, no upload." No `softwareVersion`, no mention of provenance; the page-specific `TechArticle` blocks lack `datePublished` and `dateModified`. `src/structuredData.tsx` also contains an old `HomeStructuredData` with `applicationCategory: WebApplication` (appears unused by the home page; not seen live).
- Fix: extend the description with "and read what an image's metadata claims about AI"; add `softwareVersion` from `src/version.ts`; delete the unused helper. Acceptance: `homePositioning.spec.tsx` asserts the SoftwareApplication description contains "image".

### G8 (low) Cypress support wording conflicts with the changelog
- Evidence: Cypress page and Developers: "Tested in Cypress 13.17 ... Other versions untested". CHANGELOG 0.9.0: "Maintainer CI includes Cypress 16.7.0 alongside Cypress 13".
- Fix: state both versions on `pages/CypressOcrTesting.tsx` and `Developers.tsx` (what CI runs on Electron, Linux). Acceptance: text matches the CI matrix in `.github/workflows`.

### G9 (low) Personal profile links remain outside the footer
- Evidence: `/contact` LinkedIn card; `/about` LinkedIn, LeadDev, PlatformCon; sitewide JSON-LD `Person.sameAs` LinkedIn. Spec restricts only the footer, so this is not a violation; it is a decision to record. Also the gmail address is the only email channel on Contact, Security, Privacy and Terms.
- Fix: decide and document in `site-structure` spec; consider a project address (for example a role alias) so that security, privacy and general mail do not share one personal inbox.

### G10 (low) Stale CTAs that point at the browser tool
- Evidence: `/access` button "Try the browser tool" links to `/`, which has no tool; `/about` "Try Image to Text"; Developers "Try Browser OCR"; footer Product column starts with "Image to Text"; `/labs` is a four-tool page with "Teaches" blocks.
- Fix: relabel to what the target shows (`/` becomes "Back to home"), or link directly to `/image-to-text`.

### G11 (low) Sitemap quality
- Evidence: 25 URLs, no `lastmod`, `changefreq weekly` for legal pages, six legacy converter pages at priority 0.8 beside the docs. Their titles ("Image to Text Converter - Free Online OCR Tool") and JSON-LD author `TextFromImage` (`pages/ImageToText.tsx:68` and four others) conflict with the niche.
- Fix: `scripts/build-sitemap.mjs`: emit `lastmod` from git, set legal pages to `yearly`, rank provenance, developers, rendercheck at 0.9. Rename the JSON-LD author to the maintainer Person `@id`.

### G12 (low) Security page dates
- Evidence: "Version 2.0 Effective 11 October 2026" and `npm audit` "checked 11 October 2026"; page mentions provenance only as "0.7.0 and later" and omits diff, folder mode and schemas.
- Fix: refresh the audit date at release or remove it; add one sentence on `provenance diff` and folder limits (already in `limits.ts`). Acceptance: a release checklist item in `docs/` and a test that the date is not older than the latest CHANGELOG date by more than a set margin.

### G13 (low) Terms and Privacy do not cover the provenance reader
- Evidence: Terms "Accuracy of results" covers OCR only; the provenance report's own "prohibited uses" notice is not echoed. Privacy covers browser tools and "the SDK sends nothing to us".
- Fix: add two sentences to `pages/Terms.tsx`: provenance output is not evidence of how an image was made and must not be the sole basis to accuse, penalise or clear; to `pages/PrivacyPolicy.tsx`: the CLI and MCP keep a local usage log, never sent. Bump the version and effective date.

### G14 (low) "Real-world" wording on Labs versus the honest framing on the debt page
- Evidence: `/labs` says "real-world scenarios" and "Real-world patterns"; `/what-is-verification-debt` says "written examples ..., not a count of real incidents". Labs also says "Labs experiments show RenderCheck is actively developed and responsive to real developer needs" (not checkable).
- Fix: use "worked examples" on Labs and remove the sentence.

## 4. Fine but undocumented

- `rendercheck stats`, `RENDERCHECK_USAGE_FILE` and `rendercheck init --agents ... --dry-run` appear only on Developers (stats and file) or README (init flags). Fine; not on the home or Provenance pages.
- `--quiet` for `provenance` and `provenance diff` is in the package and STABILITY.md but not on /provenance.
- Folder mode behaviour (symbolic links not followed, unusable pairs never meet a gate, `summary_counts`) is in the 0.8.0 changelog; /provenance gives only the numeric limits and "unpaired".
- The MCP failed-call shape (`{ "error": "..." }`) is in STABILITY.md only.
- `/access` and `/case-studies` exist as noindex notice pages and are excluded from the sitemap.
- npm 0.9.1 carries a SLSA provenance attestation (verified via registry), which backs the home claim; the About page says the same.
- Redirect from `freetextfromimage.com` to the new domain is in `vercel.json`.

## 5. Documented but not true (or not as worded)

- Contact: "Usually reply within 2 business days" and "within 24 hours" (no mechanism; contradicts footer, Security, SECURITY.md).
- Contact: "TextFromImage" product name; the site is RenderCheck.
- /rendercheck and Developers: "any E2E tool/framework"; "RTL layout"; "Verify PDFs" (see G6).
- Cypress pages: "Other Cypress versions ... untested" while CI runs 16.7.0 (G8).
- llms.txt: "version 0.8.0" for provenance (current 0.9.1).
- Developers Product State: "CLI and MCP server: Available in 0.6.0 ... (verify, read)" omits what 0.7.0 to 0.9.0 added (true but out of date).
- Labs: "real-world scenarios" for hand-written examples.
- Security page literal scan for "SOC" and "ISO" (negated; wording only).
- Sitewide footer line "Images are read in your browser and never uploaded" is accurate for the browser tools but is shown on pages whose product is the offline CLI and library.

## 6. Top fixes by value

1. G2 Contact rewrite (retired name and unbacked promises).
2. G1 Link schemas and STABILITY.md from Provenance and Developers; fix `/schemas/`.
3. G4 Bring About and /rendercheck to the two-product positioning and drop the duplicate JSON-LD.
4. G3 Real 404 status with noindex.
5. G5 and G6 Developers and /rendercheck wording; add negative phrases to `check-claims.mjs`.
