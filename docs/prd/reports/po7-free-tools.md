# PO7: Free browser surfaces and converter pages

Scope: /image-to-text, /image-to-text-converter, /extract-text-from-image, /copy-text-from-image, /jpg-to-word, /jpg-to-excel, /image-to-excel, /redact-image, /verify-debt-score, /ai-ui-bug-gallery, /ocr-challenge-lab, /labs.
Method: read-only. Repo clone at `.../scratchpad/fix` (HEAD 7a4481e), live site by GET (HTML saved under this folder), no tool was driven in a browser. Ratings of runtime behaviour are therefore from source and unit/e2e test existence, not from my own run, unless stated.

## 0. Cross-cutting facts

1. No acceptance criteria exist for any of these surfaces in `openspec/specs`. The only specs touching them: `site-home-positioning` (home has no browser tool; the tool "still reads text locally with no request to another origin" on its own page), `site-structure` (Resources menu lists Labs; footer columns). `specs/routes.spec.json` only says the 7 converter routes must exist. `specs/product/ocr.feature` is a generic uploader feature (preview, extract, copy, download, dark mode, a11y), written for the old home tool. The archived change `reposition-site-around-niche` explicitly deferred the decision: "converter pages and their sitemap entries are untouched here; removing them is a separate decision."
   So "claimed criteria" below come from page copy, JSON-LD and meta text, plus the privacy/security promises in `/security` and `/privacy-policy`.
2. There are two different tools behind the pages:
   - `/image-to-text` uses `ImageToTextTool` (network-proof strip, word outlines, works offline-refusal in worker).
   - `/image-to-text-converter` and `/image-to-excel` use `IntentPage` -> `HeroOCR` -> `useOCRProcessor` (older glass UI, history drawer, no network-proof strip).
   - `/extract-text-from-image`, `/copy-text-from-image`, `/jpg-to-word`, `/jpg-to-excel` are prose guides with no tool component at all (source: no Tool/Dropzone/HeroOCR import; live HTML has no file input).
3. Privacy mechanics are strong and tested: CSP `connect-src 'self'`, no analytics (`PrivacyPolicy`: no cookies, no analytics), `e2e/no-third-party.spec.ts` iterates every route, `e2e/smoke.spec.ts` asserts no off-origin request during an OCR run on `/image-to-text`.
4. Traffic: the site has no analytics by design, so the repo holds no traffic data. What I cannot know: impressions, clicks, rankings, which of the seven converter URLs bring visits, whether any visitor converts to an npm install. What the owner can pull: Google Search Console (queries, pages, 12+ months), Bing Webmaster Tools, npm download counts, GitHub referrers (Insights > Traffic), Vercel Web Analytics only if enabled (it is not loaded today). Do not decide on traffic before reading Search Console per URL.
5. Sitemap (live) lists all 12 surfaces. All pages return 200 and have a unique title, canonical and one h1.

## 1. Per-surface assessment

Rating key: Met / Partly met / Not met / Unverifiable (U).

### 1.1 /image-to-text (the real tool)
Purpose: free in-browser OCR; the page is also the target of the Security page's "check it yourself" instructions.
Claimed criteria and ratings:
- Reads text in the browser, nothing uploaded: Met. Source (`ImageToTextTool`, `networkProof`), CSP header confirmed live, e2e asserts zero off-origin requests.
- Shows proof of zero upload on the page: Met (ProofStrip, unit-tested incl. failure wording).
- "Images up to 20MB": Partly met / U. Claimed in FAQ; I did not find a size guard test (not searched exhaustively).
- "Results kept only in your browser if you use the history": Met by source (`useLocalHistory`), U for what is stored (text only vs image).
- Supports JPG/PNG/WEBP/GIF/BMP: U (no per-format test seen).
- "No signup, English only, accuracy caveats": Met; language limit is stated honestly.
- Accessibility: Met for a11y after reading (`e2e/quality.spec.ts` axe test).
Fit: Strongest honesty evidence the site has. Weak funnel: the only SDK mention is one sentence about language files. No CTA to `npx`, docs or Playwright assertion. Tagged "beta" site-wide.
Positioning conflict: footer "Product" column lists "Image to Text" first; Security and Privacy pages describe RenderCheck as "RenderCheck and the free image-to-text tool". Article JSON-LD claims author "TextFromImage" (a person named after the retired brand) and `dateModified: new Date()` (changes on every render).

### 1.2 /image-to-text-converter and /image-to-excel (IntentPage, older tool)
Purpose: SEO twins of /image-to-text with a short FAQ.
Criteria:
- Runs in browser, nothing uploaded (converter meta and FAQ): Partly met. Source says nothing is uploaded (`useOCRProcessor` comment) and the CSP enforces it, but unlike /image-to-text there is no network proof on screen and no page-specific e2e (only the generic no-third-party route loop, which does not run an OCR).
- "Processes images instantly": Not verifiable/overclaim; OCR takes seconds.
- Converter FAQ "history saves your last 20 conversions": U.
- /image-to-excel "ready to paste into Excel", "no cell structure": Met and honest (FAQ says plain text, columns organised manually). Its title "Image to Excel" over-promises relative to the FAQ.
- Duplicate content: both are near-duplicates of /image-to-text (same intent, different UI). Two implementations of the same tool is maintenance cost and an inconsistent privacy proof.
Fit: no SDK link on the page, `/guides` breadcrumb URL (see GAP-05).

### 1.3 /extract-text-from-image, /copy-text-from-image, /jpg-to-word (guides with no tool)
Purpose: long SEO guides (145 to 441 lines) written as if a tool sits on the page.
Criteria:
- "Upload your image using the dropzone above" (jpg-to-word) / "Navigate to the home page where you'll find the upload area" (copy-text-from-image, live) / "Navigate to the home page or Extract Text from Image tool" (extract-text): Not met. The home page has no upload since #224 (spec: "No browser tool on the home page"); jpg-to-word has no dropzone; the "tool" links point to the same page (`/jpg-to-word` links to itself, `/extract-text-from-image` to itself).
- "Our primary engine delivers results in under 2 seconds" (copy-text-from-image, live): Not met. There is one engine; the dual-engine/"primary engine" wording is a leftover from the removed AI fallback (hybridService comment confirms removal).
- /jpg-to-word meta "save as editable DOCX files", title "Extract Text to DOCX Format": Not met. No DOCX code exists in the repo; the page body itself says output is plain text/.txt. Meta and title contradict the body.
- Privacy ("never leaves your device"): Met in mechanism (CSP), but on pages with no tool it is a claim about nothing.
- Image-size, "confidence score", "progress stages" described in steps: Partly met; they describe /image-to-text behaviour, not these pages.
User impact: a searcher lands, cannot find the tool, bounces; Google can read this as unhelpful content (see GAP-02).

### 1.4 /jpg-to-excel (guide)
Criteria claimed (meta, FAQ, JSON-LD, body):
- "export as .xlsx" / "Export to Excel button generates and downloads a .xlsx" : Not met. No xlsx library or code anywhere; no tool on the page.
- "table-aware OCR engine preserves row and column relationships", "table structure detection", "numeric cells formatted as numbers": Not met. Contradicted by /image-to-excel on the same site ("plain text... organise into cells manually").
- "Handwritten tables are supported": Not met (English printed-text Tesseract; /image-to-text FAQ says handwriting varies).
- "Everything runs in your browser, no uploads": Mechanism Met, feature absent.
This is the most serious honesty failure in scope: FAQPage JSON-LD publishes the false .xlsx answer to search engines. It conflicts with the site's own "Every statement passes check:copy / describes only released behaviour" rule (that rule is scoped to the home page spec only).

### 1.5 /redact-image
Purpose: find emails, cards (Luhn), IBANs (mod-97), IDs, phones, API keys in a screenshot via local OCR; draw boxes; download a redacted PNG.
Criteria:
- Never uploaded: Met (CSP; same worker; `e2e/redact.spec.ts`).
- Detection kinds with validation: Met (`src/core/redact/detect.spec.ts`, Luhn/mod-97 stated).
- Output paints black into a new PNG, original pixels gone, metadata not carried: Met by e2e (re-reading the output finds nothing sensitive). EXIF stripping is a property of canvas re-encode; not separately tested (Partly).
- "Always check by eye; OCR is not perfect": Met, good honesty.
- Does not claim completeness: Met. Risk: a user trusts it for real secrets; a missed OCR word leaks. Copy mitigates it; no guarantee statement or recall number exists (Unverifiable).
Fit: Best fit of the group. It is "local OCR does a useful thing", on-brand for privacy, aimed at developers sharing bug screenshots. Funnel: no link to SDK, but the in-page privacy story reinforces the product. Hosted under Labs in breadcrumb but listed in footer Product.

### 1.6 /verify-debt-score
Purpose: 9-question self-assessment, band 0-100, share link and share image, links to the npm package and /rendercheck.
Criteria:
- Score bands as stated (0-25/26-50/51-75/76-100): Met (`src/core/debt/model.spec.ts`; `e2e/debt-score.spec.ts`).
- Shareable link restores the result: Met (hash `#r=`, no server).
- Nothing stored/sent: Met (state in URL hash; analytics functions only call `gtag` if it exists, and CSP blocks loading it). Unused `trackTool*` calls are dead code in practice.
- Recommendation copy: Partly met. "Implement OCR assertions immediately" reads as sales pressure; recommendations all point to RenderCheck, so the "assessment" is not neutral, but the page does not claim neutrality.
- "Track verification debt like you track code coverage": claim with no product feature behind it (no tracking exists). Partly met as aspiration.
Fit: Good funnel and shareable; on-theme for developers/QE leads. Risk: the score has no validation; "maturity" label is the author's model (disclosed? the page does not say the model is unvalidated, U).

### 1.7 /ai-ui-bug-gallery
Purpose: 5 worked examples (currency, missing confirmation, truncated number, blank button, locale date), each with a RenderCheck assertion; link to a 50-example dataset on GitHub.
Criteria:
- "Synthetic, not real incidents": Met on the page. Labs page says "worked examples" and "real-world examples"/"real-world patterns": Not met (contradiction between pages).
- Each example's assertion is runnable: Partly met. The text says "OCR finds £ instead of $", but I saw no tested code that executes the assertion on a fixture (`e2e/playground.spec.ts` covers the gallery page and playground; U what it asserts).
- Dataset of 50: Unverifiable from the site; `dataset/` exists in repo (not counted).
Fit: Strong content marketing for the developer positioning: shows the failure that the SDK catches. Links to /rendercheck and /developers: Met.

### 1.8 /ocr-challenge-lab
Purpose: weekly screenshot challenge, graded in the browser, score saved in localStorage, shareable.
Criteria:
- "A new screenshot with hidden bugs every week": Not met. `CHALLENGES` has 3 entries and rotates by week index (`challengeForDate` modulo 3), so the same three repeat every three weeks. "New" is false after week 3; "Weekly challenges keep skills sharp" is a content-supply promise with no editorial pipeline.
- "Graded in your browser, real score": Met (`grade.spec.ts`).
- "Track your progress" (Labs): Partly met: best score per challenge in localStorage, nothing else; private-mode handled.
- "Share your results": Met (text + share image, unit-tested).
- Zero upload: Met.
Fit: Engagement toy. Tangential to the SDK; the screenshot-bug theme matches the product. Low maintenance if you drop the "weekly/new" claim.

### 1.9 /labs
Purpose: index of the above four tools.
- Lists four tools marked "live": Met (all return 200).
- "Learn from real examples" / "real-world patterns": Not met against gallery ("synthetic").
- Does not list the converter pages (correct) but footer still puts Image to Text under Product.
- In header Resources menu (spec site-structure) so reachable: Met.

## 2. Fit with the developer-tool product

| Surface | SDK funnel | Privacy/honesty consistent | Copy contradicts positioning |
|---|---|---|---|
| /image-to-text | Weak (no CTA) | Yes, best-in-class | Yes: "Free Online OCR Tool" title, student/translator personas, author name TextFromImage |
| converter, image-to-excel | None | Mostly (no on-page proof) | Yes: consumer converter framing |
| extract / copy / jpg-to-word | None | Mechanism yes, but features and "home page upload" false | Yes, strongly |
| jpg-to-excel | None | No: false xlsx/table claims | Yes, and false |
| redact-image | Indirect | Yes | Mild (consumer wording, but relevant to developers) |
| verify-debt-score | Direct (npm link, /rendercheck) | Yes | No |
| ai-ui-bug-gallery | Direct | Yes ("synthetic") | No |
| ocr-challenge-lab | Indirect | Overclaims "new every week" | No |
| labs | Indirect | "real examples" wrong | No |

Net: the three Labs content surfaces and the debt score support the new positioning; the converter family does not, and half of it makes statements the product cannot back. The tool itself (/image-to-text) is the evidence for the site's privacy claim, which makes it different from the other converter pages.

## 3. Gaps

| ID | Severity | Surface | Evidence | User impact | Fix |
|---|---|---|---|---|---|
| GAP-01 | High | /jpg-to-excel | FAQ JSON-LD and body promise .xlsx export, "Export to Excel" button, table structure detection, handwriting; no xlsx code in repo; /image-to-excel says plain text only | Searchers and the Google result snippet get a false product claim; honesty claim damaged | Rewrite to what exists (OCR text, paste into sheet) or noindex/redirect to /image-to-excel; remove the false FAQ answers from JSON-LD |
| GAP-02 | High | /jpg-to-word, /extract-text-from-image, /copy-text-from-image | Pages instruct "dropzone above" / "home page upload area" but have no tool; home has none since #224; self-links | Dead end, bounce, thin-content risk | Embed the shared tool, or point CTA to /image-to-text, or redirect; fix the self-links |
| GAP-03 | High | /jpg-to-word | Title/meta "save as DOCX" but body says .txt only; no DOCX code | False claim in SERP | Change title/meta to "JPG to text for Word"; or remove page |
| GAP-04 | Medium | copy-text-from-image | "our primary engine" wording; single engine since AI fallback removed | Confusing, stale | Reword (see hybridService comment) |
| GAP-05 | Medium | All IntentPage and ImageToText/guide pages | Breadcrumb JSON-LD points to `/guides`, which returns 200 with the home page (SPA fallback, title "RenderCheck: check what AI ships") rather than a 404 | Invalid structured data, soft-404 | Remove the "Guides" level or create the page; return 404 for unknown routes |
| GAP-06 | Medium | All Article JSON-LD | `dateModified: new Date()` at render; ImageToText author name "TextFromImage", others the maintainer | Misleading freshness signal; brand leftover | Use a real date constant; use one author entity |
| GAP-07 | Medium | /ocr-challenge-lab | 3 challenges, modulo rotation vs "new screenshot every week" | Visible after week 3; erodes trust | Reword to "rotating challenges" or add content |
| GAP-08 | Medium | /labs vs /ai-ui-bug-gallery | "real-world examples/patterns" vs "synthetic" | Contradiction | Align Labs copy to "synthetic" |
| GAP-09 | Medium | /image-to-text, converters | No SDK/Playwright/`npx` CTA, no link to /developers | Free-tool visitors never see the developer product | One contextual CTA block ("run this in your test: assertion snippet") |
| GAP-10 | Medium | Footer, Security, Privacy | Footer Product column leads with Image to Text; Security/Privacy define RenderCheck as "and the free image-to-text tool" | Positioning contradiction; removing the tool would orphan the Security "verify yourself" steps | Reorder footer; if the tool stays only as a demo, rephrase; if removed, rewrite the Security verification section to use the SDK or Redact tool |
| GAP-11 | Medium | /image-to-text-converter, /image-to-excel | Two OCR UIs; the older one lacks the network proof; no OCR e2e on these routes | Inconsistent privacy proof, double upkeep | Reuse `ImageToTextTool` in IntentPage |
| GAP-12 | Low | Consumer personas | "Content Creators, Students, Archivists, Translators" lists on /image-to-text and guides | Off-positioning copy, but not false | Trim or keep only if tools stay |
| GAP-13 | Low | /verify-debt-score | Dead `trackTool*` calls; "Track verification debt like code coverage" with no feature; "immediately" tone; model unvalidated | Minor | Remove dead calls, soften copy, add "author's model" disclosure |
| GAP-14 | Low | /redact-image | No stated limit on detection recall; EXIF removal not separately tested | Over-trust risk for secrets | Add a test that output has no EXIF; keep the "check by eye" notice, add a "not a guarantee" line |
| GAP-15 | Low | Acceptance | No openspec spec for any of these surfaces; `ocr.feature` stale | Nothing to gate changes against | After the decision, write one spec per surviving surface |
| GAP-16 | Low | `/image-to-text` | 20MB limit and format list in FAQ without visible test | Possible false claim | Add a test or soften |

## 4. Option analysis (neutral)

Common to all: search effects below are directional only; no number is known. Keep, 301-redirect, 410/404 and noindex have different SEO consequences: a 301 to a close-intent page passes most relevance, noindex drops the page from the index over weeks, 404/410 drops it faster and loses all inbound links' value.

### 1. /image-to-text
- Keep as is: benefit, it is the public proof of the zero-upload claim and the target of the Security instructions; risk, title and personas keep reading as a consumer converter.
- Enhance: add SDK CTA, developer framing (screenshot checks), reduce persona lists. Benefit: funnel and positioning; risk, rewriting title may lose ranking for "image to text" queries (unknown).
- Repurpose as "Try the OCR engine": rename to a demo of what the SDK reads. Benefit: coherent story; risk: loses head-term intent, ranks lower.
- Remove/redirect (to /developers or /redact-image): benefit, cleanest positioning; risk, loses the strongest privacy evidence, breaks Security page instructions and e2e/spec coverage, drops whatever traffic it has (unknown).

### 2. /image-to-text-converter
- Keep: benefit none beyond SEO; risk: duplicate of /image-to-text, inconsistent proof.
- Enhance: swap in the real tool. Benefit: consistent proof; risk: still duplicate content.
- Repurpose: none sensible.
- Redirect 301 to /image-to-text: benefit, removes duplicate and keeps most link value; risk: loses the exact "converter" query landing page.
- Remove: same as redirect but worse for links.

### 3. /extract-text-from-image and /copy-text-from-image
- Keep as is: benefit zero effort; risk, GAP-02/GAP-04 stay, thin/unhelpful content.
- Enhance: embed the tool and fix copy. Benefit: pages become useful; risk: more pages to maintain for the same intent as /image-to-text.
- Repurpose as guides for developers ("copy text from a screenshot in a test"): benefit on-brand; risk: loses non-developer queries.
- Redirect to /image-to-text: benefit: consolidates; risk: loses long-tail variants (unknown value).
- Remove: benefit, simplest; risk, same loss without link transfer.

### 4. /jpg-to-word
- Keep: risk, false DOCX claim; must at least fix title/meta.
- Enhance: embed tool, honest "text for Word" framing. Benefit: keeps the query; risk: still a consumer page.
- Redirect to /image-to-text: benefit, honest; risk: loses "jpg to word" intent (competitive, high-volume query family, but I cannot say if the site ranks).
- Remove: as above.

### 5. /jpg-to-excel and /image-to-excel
- Keep as is: not defensible for /jpg-to-excel (false claims).
- Enhance: build real table/.xlsx export. Benefit: real feature; risk: significant scope far from the SDK, support burden, still plain Tesseract quality on tables.
- Repurpose (honest text-for-sheets pages): benefit, retains query; risk: weak offering, low conversion.
- Redirect both to /image-to-text: benefit, removes the false claim; risk: loses the Excel query family.
- Remove /jpg-to-excel, keep /image-to-excel with honest copy: middle path.

### 6. /redact-image
- Keep: benefit, privacy-forward, developer-relevant, tested; risk: security expectations (leaked secret on missed OCR).
- Enhance: add SDK link, "redact before attaching a bug screenshot" angle, EXIF test, recall disclaimer. Benefit: best fit; risk: more claims to defend.
- Repurpose: none needed.
- Remove: risk, the strongest non-SDK utility goes; benefit, smaller attack/claim surface.

### 7. /verify-debt-score, /what-is-verification-debt
- Keep: benefit: aligned, shareable. Risk: model unvalidated, sales tone.
- Enhance: neutral language, link from both docs and Labs, add a CI-gate suggestion tied to the SDK. Benefit: funnel; risk: low.
- Remove: benefit, fewer claims; risk, loses the clearest developer-audience content.

### 8. /ai-ui-bug-gallery
- Keep/enhance (add copy-paste Playwright snippet per example, link to dataset): benefit best funnel; risk low. Remove: loses best demonstration of the problem.

### 9. /ocr-challenge-lab
- Keep with honest copy ("rotating", not "new weekly"): benefit: engagement at no cost; risk: low value if no content is added.
- Enhance: more challenges, per-challenge SDK assertion: benefit: funnel; risk: content upkeep.
- Remove: benefit, fewer promises; risk, small share-loop loses.

### 10. /labs
- Keep: benefit, a single honest place for experiments; risk: "Labs" implies unfinished things.
- Enhance: align copy ("synthetic"). Remove: only if all children go.

## 5. What the maintainers need to decide with data
- Pull Search Console for the 7 converter URLs plus /redact-image, /image-to-text: impressions, clicks, queries, referring pages, last 12 months. This decides redirect-versus-keep more than any content argument.
- Check npm downloads and GitHub traffic around the dates the pages launched, to see if any visits correlate. The site has no analytics, so on-site conversion cannot be measured today.
- Whichever way it goes, GAP-01, GAP-02 and GAP-03 are false-claim fixes that are independent of keep/reduce/remove and should be treated as bugs regardless of the product decision.
