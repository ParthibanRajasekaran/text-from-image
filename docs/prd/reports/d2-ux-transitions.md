# d2-ux-transitions: premium journeys, transitions and proof for getrendercheck.com

Slice: product UX and information architecture. Read-only on the repo. Evidence lives in `/private/tmp/claude-501/-Users-anushkaparthiban/ec2fae37-f4fa-4dd1-88fa-f423297bb847/scratchpad/review/design/d2/` (`refs/` 36 reference screenshots plus `refs.json`, `site/` audit screenshots, `proto/` prototype and its screenshots, `*.mjs` Playwright scripts).

Measured on 2026-12-28 with Playwright chromium at 1440x900 and 390x844 (mobile emulation, touch).

---

## 0. Executive verdict

RenderCheck is already above the "AI-generated page" floor on correctness: one `main` per route, CLS 0 to 0.02, no horizontal overflow at 390, 44 px mobile targets in header and code blocks, a visible focus ring on every tab stop, an honest limits strip. What makes it still read as a side project is not polish of any one element but **seams between them**:

1. Routes swap with a bare "Loading" text on an empty page (about 120 to 300 ms), no continuity, no transition.
2. Several primary links are plain `<a href>` and cause a full document reload, so even a transition system would not engage.
3. The first-run path stops at "copy a command". Nothing shows the visitor what success looks like in place, and nothing says what to do next.
4. Proof is scattered: the strongest proof (real CLI output, `conclusive: false`, `headline: lost`) is present but is not a designed, repeatable pattern.
5. Residual generic or stale surfaces: a 404 that still sells "Image to Text", a Contact page titled "TextFromImage", a footer Product column led by browser tools.

All of the proposed motion fits inside the existing tokens (120 / 200 / 400 ms, `cubic-bezier(0.22, 1, 0.36, 1)`), needs no dependency, and respects the CSP (no scripts, fonts or requests added).

---

## 1. Reference study (18 sites)

Method: Playwright chromium from the clone, 1440 and 390 screenshots (`refs/<name>-d.png`, `-m.png`), plus DOM probes for `@view-transition` / `::view-transition-*` rules, `animation-timeline`, `role=tab` counts, `kbd` counts, and the most common computed `transition-duration` and easing among links and buttons. Navigation probes wrapped `document.startViewTransition` and clicked an internal link. Figures are what the live sites reported on that day; they will drift.

| # | Site | URL | Measured or observed | Takeaway for RenderCheck |
|---|---|---|---|---|
| 1 | Bun | https://bun.sh | Cross-document `@view-transition { navigation: auto }`; `::view-transition-old/new(root)` 120 ms with an ease-out curve; header gets `view-transition-name: site-header`; 73 controls on `0.15s cubic-bezier(0.22, 1, 0.36, 1)` (the same curve as ours); install command with copy icon directly under the H1, OS toggle (macOS and Linux / Windows), `/` search key hint; benchmark tabs (bun compile / install / Express) | The closest match to our brand and the best model: install line in the hero, OS toggle, 120 ms root fade, header persists. Copy: `aria-label="Copy install command"`, a stable name |
| 2 | Linear | https://linear.app | Uses `::view-transition-*(root)` with `mix-blend-mode: normal` and kills them under `prefers-reduced-motion`; 0.1 s and 0.15 s `ease` on controls; hero product UI is a live-looking, typed, animated state rather than a screenshot | Real product UI as the hero. Keep motion at 100 to 150 ms on hover. Explicit reduced-motion kill switch for view transitions |
| 3 | Vercel | https://vercel.com | 0.1 s and 0.15 s `cubic-bezier(0.4, 0, 0.2, 1)`; 2 sticky elements; `animation-timeline` present; cross-document view transitions declared | Fast, neutral easing; sticky sub-navigation for long pages; scroll-driven CSS used sparingly |
| 4 | Stripe | https://stripe.com | 0.3 s `cubic-bezier(0.25, 1, 0.5, 1)` on all hover states; two canvases (gradient mesh); no view transitions | A single long expo-out curve for everything is what reads as "expensive". Gradient is a one-off; we do not need it |
| 5 | Raycast | https://www.raycast.com | 29 `<kbd>` elements; `view-transition-name` on a fading container; 0.3 s `ease` | Keyboard hints as visual language: shows that keyboard-first is the product. For us: `/` or `.` shortcuts are optional, kbd hints for copy (`C`) only if real |
| 6 | Resend | https://resend.com | 29 tabs (code samples per language); 0.2 s `cubic-bezier(0.4, 0, 0.2, 1)`; hero secondary action is "Copy agent prompt" with copy icon; tooltip on copy (`aria-label="Copy to clipboard"`, name stable) | Tabbed snippets per language, a copy action that is a first-class hero button, tooltip feedback with stable name. Serif display against sans body gives instant brand voice |
| 7 | Framer | https://www.framer.com | Cross-document view transitions; video in hero; sticky nav | Page-level continuity matters more than any single effect |
| 8 | Apple (MacBook Pro) | https://www.apple.com/macbook-pro/ | 0.32 s `cubic-bezier(0.4, 0, 0.6, 1)`; scroll-timeline CSS; sticky local nav with product anchors | Sticky local nav with anchors for long product pages: our `OnThisPage` equivalent. Scroll-driven sections tell a story only when each step has one sentence |
| 9 | Notion | https://www.notion.com | 7 sticky elements; 3 tabs; 0.15 s and 0.2 s mixed easing; view transitions declared | Tabs for use-case storytelling above the fold; keep durations 150 to 200 ms |
| 10 | Arc | https://arc.net | 7 `<kbd>`; 0.2 s `ease`; minimal motion | Restraint: motion only where there is a state change |
| 11 | Superhuman | https://superhuman.com | 5 tabs; 0.2 s `ease-in-out`; video | Persona tabs; the page leads with speed claims backed by demo, which we must not copy (no adoption or speed claims for us) |
| 12 | Cursor | https://cursor.com | 0.14 s `cubic-bezier(0.25, 1, 0.5, 1)`; 0.1 s `ease`; view transitions declared; two product videos | Sub-150 ms on interactive states. Product video loops are a licence we do not use (no looping animation by spec) |
| 13 | Warp | https://www.warp.dev | 6 tabs; 0.12 s and 0.3 s `ease`; canvas | Terminal-native product: output panel as hero artefact. Tabs between use cases |
| 14 | Railway | https://railway.com | 7 tabs; 4 sticky; 3 canvases; 0.15 s and 0.2 s `ease` | Sticky storytelling sections with a pinned visual and scrolling text. We can use a static version (no canvas) |
| 15 | Neon | https://neon.com | 0.2 s and 0.3 s `cubic-bezier(0.4, 0, 0.2, 1)`; 5 videos | Dev-database positioning with code beside prose. Not a motion model for us |
| 16 | Astro | https://astro.build | 11 tabs; view transitions declared and productised; 0.15 to 0.5 s; `animation-timeline` | The framework that ships View Transitions treats them as a feature of the site itself. Tabbed install snippet is the primary pattern |
| 17 | Clerk | https://clerk.com | 0.15 s and 0.2 s; 12 controls with background and box-shadow transitions; one canvas | Subtle box-shadow lift on cards, not scale |
| 18 | Supabase | https://supabase.com | 9 tabs; 0.2 s `cubic-bezier(0.22, 1, 0.36, 1)` (same curve as ours) | Tabs for language and framework, same easing as our token |

Awwwards, CSS Design Awards and FWA winners were treated as a category rather than scraped (their winners are mostly WebGL or heavy canvas experiences that our CSP and "nothing loops" rule rule out). What transfers from that category is the discipline: one signature interaction per page, motion tied to meaning, typography doing the heavy lifting, and strict restraint everywhere else.

### Cross-reference takeaways (measured)

- **Hover and focus**: 100 to 150 ms is the modal duration (Linear 0.1 and 0.15, Vercel 0.1 and 0.15, Bun 0.15, Cursor 0.14, Clerk 0.15). Our `--duration-fast: 120ms` is exactly in range.
- **Page transitions**: the premium end uses a short root cross-fade (Bun: 120 ms) with the header excluded via `view-transition-name`. Nobody animates a long slide between documentation pages.
- **Easing**: either one expo-out curve (Stripe 0.25,1,0.5,1; Cursor same; Bun and Supabase 0.22,1,0.36,1) or the Material standard 0.4,0,0.2,1. Ours matches Bun and Supabase.
- **Install**: Bun, Astro, Resend and Supabase put a copyable command in the first screen and use tabs (package manager, OS, language) to answer "which one am I". All four use a stable accessible name on the copy control.
- **Reduced motion**: Linear zeroes view-transition animations explicitly. Our global rule (0.01 ms) does not cover pseudo-elements by default; see section 3.4.
- **Proof**: the strongest developer pages put real output in the hero (Linear's product UI, Warp's terminal, Bun's benchmark with a "reproduce" link). Bun's "reproduce" link is the model for our "re-run" and "schema" links.

---

## 2. Journey audit of the live site

Severity: **S1** blocks or misleads; **S2** noticeable friction or inconsistency; **S3** polish. Evidence file in brackets.

### Site-wide facts measured

- Routes checked (desktop and 390): `/`, `/developers`, `/provenance`, `/security`, `/rendercheck`, `/changelog`, `/about`, `/access`, `/labs`, `/contact`, `/privacy-policy`, unknown path. All have exactly one main landmark, CLS 0 to 0.0198, zero horizontal overflow, zero console errors.
- Home page height is 8,022 px at 1440 and 13,280 px at 390. Developers is 8,054 and 10,498. Provenance is 8,117 and 10,073.
- Header tab order on `/`: Skip link, brand, Product, Provenance, Docs, Changelog, Resources, GitHub, theme, Copy install command, Read the docs, Try the CLI. Every stop showed a visible ring. [site/ journeys log]
- Route change `/` to `/provenance` (client navigation): main shows the "Loading" fallback first, then 9,224 characters of content about 300 ms later in the same observer run. No scroll restoration problem (scrollY 0). `site uses view-transition css: false`.

### Journey 1: land on `/`, try the SDK in under five minutes

Time to first success today: roughly 90 to 120 seconds if the visitor is comfortable in a terminal (copy `npm i -D ...` or the `npx` line, run, read output). That is good. The experience around it is what is thin.

| # | Finding | Sev | Evidence |
|---|---|---|---|
| 1.1 | **"Try the CLI" does not do what it says.** It is an anchor to `#try-the-cli` (a scroll to the terminal block); clipboard remained empty after the click. The spec calls it "showing and copying", but the first interaction is a scroll of about 0 px on desktop because the block is already visible. The visitor sees nothing happen. | S2 | site/j1-after-trycli-d.png |
| 1.2 | **Two install commands, two different jobs, no explanation.** The header pill copies `npm i -D @rendercheck/sdk`, the hero block copies `npx @rendercheck/sdk provenance photo.png`. Neither says which to use first. There is no package manager choice (pnpm, yarn, bun users must edit the command). | S2 | site/home-d.png |
| 1.3 | **No "what happens next" after copy.** After copy the only feedback is a label change. No prompt to run it, no "expect this output". The home page shows the output further down, but not tied to the command. | S2 | home-d.png |
| 1.4 | **Mobile: the hero command breaks mid-word** (`provena` / `nce`) because the block wraps instead of scrolling. It reads as a rendering bug. | S2 | site/home-m.png |
| 1.5 | **Primary calls to action reload the document.** The final CTA row and the author block use plain `<a href="/developers">`, `/provenance`, `/about`, `/contact` in `HomepageMinimalPremium.tsx` instead of router `Link`. A full reload throws away the shell, the theme flash protection and any chance of a transition. | S1 for the transition system, S3 otherwise | components/home/HomepageMinimalPremium.tsx lines near "Read the docs" and "About the author" |
| 1.6 | Home is very long (13,280 px on mobile) and the same three facts (local, no upload, limits) appear in the hero, the pipelines section, the proof section, the limits strip and the "Developer beta" card. Repetition reads as filler to a skimming developer. | S2 | home-m-full.png |
| 1.7 | Footer Product column leads with "Image to Text" and "Redact an image". The home hero deliberately has no browser tool call to action, so the footer contradicts the positioning. | S2 | components/shell/Footer.tsx |
| 1.8 | Hero secondary line "Works with Playwright, Cypress and GitHub Actions" is plain text; none of the three is a link or a proof. | S3 | home-d.png |

### Journey 2: check an image's provenance from the CLI

| # | Finding | Sev | Evidence |
|---|---|---|---|
| 2.1 | `/provenance` hero code block is cropped at the right edge (`photo.png` fades out) with a "scroll" cue; the command is the single most important thing on the page and it is not fully visible at 1440. | S2 | site/provenance-d.png |
| 2.2 | The hero example is `provenance diff ... headline: lost`, a two-line snippet, but a first-time visitor has not run `provenance` (single file) yet. The page leads with the advanced command. | S2 | provenance-d.png |
| 2.3 | The path to success is Quickstart (button) then Sample output (another section). The sample output is not beside the quickstart command, so the visitor has to scroll between cause and effect. | S2 | provenance page order: answers, quickstart, output |
| 2.4 | No "what you will see" legend next to the output: outcome (4 names), `conclusive`, exit codes. They exist but live in later sections. | S3 | provenance page |
| 2.5 | Nothing offers a file to try it on. The visitor must find an image first. A tiny, committed, synthetic sample image and its report (downloadable from `/` as a static asset) would shorten time to first success. Must be labelled synthetic. | S2 (opportunity) | n/a |
| 2.6 | Label inconsistency: header says **Docs**, URL is `/developers`, breadcrumb says **Developers**, page title is "RenderCheck Developers", H1 is "Developer Documentation", footer says "Documentation". Five names for one place. | S2 | developers-d.png, Footer.tsx |

### Journey 3: engineering lead wants proof of trustworthiness (security, stability, limits)

| # | Finding | Sev | Evidence |
|---|---|---|---|
| 3.1 | **Proof is split across four pages** with no overview: home proof section, `/security`, `/provenance#trust` and `#limits`, `/about`. `/security` headings are Scope, How images are handled, Architecture, Verify it yourself, Security headers, SDK/CLI/agents, Third-party requests, Reporting. It does not mention the JSON Schemas or the stability policy (text scan: schema false, stability false). The stability policy is not reachable from `/security` or `/developers` at all (no "stability" string in the Developers main). | S1 for the lead persona | j2b.mjs output |
| 3.2 | Trust pages feel like legal text (long prose, no scannable checks). No place shows "run this command and see this output" as proof. | S2 | site/security-d.png |
| 3.3 | Contact and `/security` expose a plain-text maintainer email. This is a privacy and spam decision for the owner, flagged only (not a design change). | S3 | audit output |
| 3.4 | `/contact` browser title is still "Contact TextFromImage: Bug Reports & Feature Requests". Stale brand on a trust-adjacent page. | S1 (credibility) | audit.mjs |
| 3.5 | Developers "Product State" lists Browser OCR as a "Live" card at the top of the page. For an engineer evaluating the SDK this competes with the product the home page leads with. | S3 | developers-d.png |
| 3.6 | The "Developer Beta" badge is the only status device. There is no changelog hint, no "what changed in 0.9.1" on the surface that matters (home). Version is shown on docs pages only. | S3 | home-d.png |

### Journey 4: agent-builder wants the MCP setup

| # | Finding | Sev | Evidence |
|---|---|---|---|
| 4.1 | **MCP is the seventh item** in the Developers on-page nav and sits near the end of the page (after Examples). An agent builder scrolls about 5,000 px or must read the sidebar. There is no `/mcp` or `/agents` page and no header entry. | S1 for this persona | developers-d.png |
| 4.2 | The "For AI agents" section opens with a long paragraph. The three things the builder needs (a copyable client config JSON, the tool names, the first call to try) are in prose, not in a tabbed config block per client. | S2 | j2b output |
| 4.3 | Home Pipelines section mentions the MCP server, but the link goes to `/developers` (top), not `/developers#agents`. | S2 | HomeSections.tsx |
| 4.4 | The Registry name (`io.github.<owner>/rendercheck`) is displayed in prose rather than as a copyable value with a link to the listing. | S3 | j2b output |

### Journey 5: arrive on `/provenance` or `/developers` from search

| # | Finding | Sev | Evidence |
|---|---|---|---|
| 5.1 | No "where am I, where do I go next" strip: the visitor sees a breadcrumb and an on-this-page rail, but not "Next: Quickstart then Sample output then CI gate". | S2 | provenance-d.png |
| 5.2 | Install appears on Developers only through the hero code block and an "Install" button; the hero command is `npm install --save-dev` while the header pill says `npm i -D`. Two phrasings of the same command. | S3 | developers-d.png |
| 5.3 | Arriving mid-page via an anchor (`/developers#agents`) works and lands correctly under the sticky header (checked at 390). | pass | site/developers-agents-m.png |
| 5.4 | Page title for Developers is "RenderCheck Developers: SDK Reference & Quick Start"; H1 is "Developer Documentation". Search snippet and on-page promise differ. | S3 | audit.mjs |

### Cross-cutting: navigation, footer, errors, loading, themes, keyboard, mobile menu

| # | Finding | Sev | Evidence |
|---|---|---|---|
| X.1 | **Route loading flash.** `RouteFallback` renders the word "Loading" on an empty page for about 100 to 300 ms between click and content. The footer stays pinned (min-height works, no CLS), but visually it is a blank page with a word. Lazy pages are not prefetched on hover or focus. | S1 | site/trans-docs-120.png |
| X.2 | **No route transition at all.** The header persists (good) but content hard-swaps. The home scroll scan line and 0.4 s `reveal` (y: 24) exist, but nothing carries the visitor across a route. | S2 | journeys log |
| X.3 | **Unknown URL returns HTTP 200** with the 404 UI (vercel.json rewrites everything to `_shell.html`). The title says 404, but search engines and monitors see a soft 404. | S1 | audit.mjs: `d /this-page-does-not-exist 200` |
| X.4 | **404 copy and links are from another product**: "Oops!", "Go Back Home", "Try Image to Text", and popular pages JPG to Word, Image to Excel, Extract Text. None of these are what the home page leads with. | S2 | site/this-page-does-not-exist-d.png |
| X.5 | **Mobile menu does not take over the screen.** The panel is about 625 px high and the page content (hero code block and its Copy button) shows through underneath. No scrim, no animation, no body scroll lock visible. It works (focus moves in, Escape returns focus to the toggle, all items 44 px) but looks unfinished. | S2 | site/mobile-menu-m.png |
| X.6 | Mobile menu lists Playwright, Cypress, Verification debt and Labs flat under a "Resources" label; GitHub is placed after Labs inside the Resources group so it reads as a resource. | S3 | mobile-menu-m.png |
| X.7 | Dark mode works and persists (`class=dark` after navigation), but the theme toggle icon is a moon in both states on the light screenshot and there is no transition on the toggle: the whole page flips in one frame. A 200 ms colour transition on `background-color` and `color` for root is cheap. | S3 | site/home-dark-d.png |
| X.8 | Keyboard: every tested stop has a ring; Escape closes the Resources menu and returns focus to the trigger. Tab order on home visits "Copy code" (y 1033) before "Copy the provenance command" (y 722): DOM order differs from visual order in the two proof cards. | S2 | tab stops log |
| X.9 | Reduced motion: the scan line is removed (`ScrollScanLine` returns null) and the global rule cuts transitions. The `MotionConfig reducedMotion="user"` also drops transforms. Good. Not yet covering View Transitions because none exist. | pass | journeys log |
| X.10 | Targets: inline text links in paragraphs are under 24 px high (LeadDev, PlatformCon 2026, "image provenance", "Get in touch"). WCAG 2.2 exempts inline links in a sentence, so not a violation, but the spec says 24 px "in the header, footer and code blocks" only, so this is consistent. Flagged for awareness. `/rendercheck` has two small INPUT targets (checkboxes) under 24 px: worth a check. | S3 | audit.mjs |
| X.11 | "Payment succesful" misspelling in the hero demo is the deliberate synthetic defect; labelled "synthetic example" per spec. The mobile layout cuts the label from the fold. Keep, but confirm the synthetic label is visible without scrolling at 390. | S3 | home-m.png |

### Where the experience still feels generic

- Three identical bordered cards in a row (CI section, "Developer beta" section, bento) with the same rounded-2xl radius and same type: the rhythm of a template.
- Section headings are all `text-3xl font-semibold tracking-tight`. No section has a distinct visual signature.
- The home hero is centred with a grid backdrop, which is the most common developer-tool hero in 2025 to 2026 AI-built pages. The two-card proof pair underneath is the distinctive part and is below the fold at 900 px.
- Every code surface is the same dark block; none is allowed to be special (no diff view with removed/added lines, no side-by-side).

---

## 3. Proposals

### 3.1 Information architecture

**Header (keep spec order, only label and behaviour changes)**: Product, Provenance, Docs, Changelog, Resources, GitHub, install control. Keep exactly. Changes:

- One name per destination: **Docs** everywhere (breadcrumb "Docs", H1 "Docs: install and reference" or keep H1 as "Developer documentation" but breadcrumb and title match "Docs"). Keep URL `/developers`.
- The install control becomes a split control: the left part copies; the right part is a 44 px chevron that opens a four-item menu (npm, pnpm, yarn, bun). The choice persists in `localStorage` (try/catch) and is shared with every snippet on the site. No new header item is added, so the `site-structure` header spec holds.
- Active marker is a single shared element (see 4.3).

**Footer**: keep four columns. Changes: Product column leads with RenderCheck (overview), Provenance, Docs, Labs; "Image to Text" and "Redact an image" move under Labs (Labs still links to them); Trust gains "Stability policy" and "JSON Schemas" (both exist as published artefacts: `public/schemas/*.json`, stability policy in the repo). Add one line above the columns: current version and "Developer beta", sourced from the build version module (no counts).

**New destination (optional, medium effort)**: `/developers#mcp` is promoted into its own anchor in the header install menu and in the home Pipelines link, instead of a new page. A `/mcp` page is deferred; the cost is higher than a re-ordered section.

### 3.2 Home page storyboard (`/`)

Principle: one hero, two proofs, one path. Every section ends with the next action. Target length: about 6 screens at 1440, about 9 at 390 (from 13).

| Beat | Section | What the visitor sees | Interaction | Next action |
|---|---|---|---|---|
| 1 | Hero | H1 "Check what AI ships", lead, **install block with package-manager tabs** (npm, pnpm, yarn, bun, plus "npx once"), copy. Under it a single quiet line "Then run: `npx @rendercheck/sdk provenance photo.png`" | Tabs, copy with check-draw (200 ms), the second line has its own copy | "Verify it works" anchors to beat 2 |
| 2 | Two proofs (still the hero, per spec) | Left: failing assertion (expected vs read) labelled synthetic. Right: real provenance report `ai_claim_in_metadata`, `conclusive: false` | Output lines resolve in 60 ms steps on first view (not looping); `Run sample` re-plays once | "Read what each field means" links to `/provenance#output` |
| 3 | Built for pipelines | `--fail-on`, the three exit codes, MCP, schemas, stability (existing content) as **one 3-up row** with a code snippet per item and the single link `/developers#...` per item, MCP linking to `#agents` | Scroll-driven reveal, once | "Add it to CI" |
| 4 | Proof a visitor can check | Four checkable rows (signed attestation, MIT, schemas, no network calls) as a table with a link per row and **a "check it yourself" command** under each where one exists (`npm audit signatures`, `ls`/link to schema folder) | Row hover: 120 ms background; no motion otherwise | "Open the proof page" (new anchor on `/security`) |
| 5 | What it will not claim | The existing limits strip, unchanged in content, visually inverted (dark band) to read as the honest counterweight | Sticky none | "Read the limits" |
| 6 | CI | Existing workflow snippet plus the 3 bullets | Copy | "Docs" |
| 7 | Status and close | "Developer beta" card with two actions (Docs, Provenance) and the GitHub link; the author block moves to `/about` with a one-line link here | none | none |

Removed or merged: LegibilitySlider and BentoGrid get a decision from the owner (not audited for content here); the author photo block moves to About. The page loses roughly 30 to 40 percent of height by merging proof and limits duplicates.

### 3.3 Provenance page storyboard (`/provenance`)

Goal: a first-time visitor runs one command and understands the output in under two minutes.

| Beat | Section | Content |
|---|---|---|
| 1 | Hero | Eyebrow "Provenance" and version, H1 "Image provenance for developers" (or "What an image file claims about AI"), lead sentence, two actions: **Run it** (anchor) and **README and reference**. The hero artefact is the single-file command `provenance photo.png` with its full report, not the diff. Diff appears in beat 3. |
| 2 | Try it | Step 1 install tabs (shared state), step 2 run, step 3 "Read the result": the output panel with **annotated fields** (hover or focus a line to highlight its meaning in a side column: outcome, summary, conclusive, signals). Accessible as a definition list; the annotation is not hover-only. |
| 3 | Did the claim survive? | The diff command and `headline: lost` rendered as a three-line before/after panel (original outcome, processed outcome, headline). Diagram 1 (where metadata is lost) sits beside it, sticky while the three diagram steps scroll (desktop only, static stack on mobile). |
| 4 | Built to be embedded | CLI, MCP, library tabs, each with a runnable snippet and exit code table. |
| 5 | Why you can trust the verdict | A **proof table**: schema validation (link), untrusted text sanitiser (diagram 3), no network, signed build. Each row has a command or link. |
| 6 | Limits | Moved earlier visually via a persistent "What this will not tell you" chip in the on-this-page rail, still the last section. |

### 3.4 Transition system

All values reuse the tokens in `index.css`. Nothing loops. Nothing needs a library.

| Layer | Spec | Duration | Easing | Notes |
|---|---|---|---|---|
| Hover, focus, press (links, buttons, tabs) | colour and background only; press scale 0.97 on 120 ms | 120 ms (`--duration-fast`) | `--ease` | No hover lift on cards; border-colour change only |
| Tab indicator | one element, `transform` and `width` | 200 ms (`--duration-base`) | `--ease` | Measured by `offsetLeft` and `offsetWidth`; recalculated on resize |
| Copy feedback | icon swaps to a check that draws (`stroke-dashoffset`), label text "Copy" to "Copied", colour to the good token; name unchanged; one polite live region outside | draw 200 ms, state held 1,800 ms (existing) | `--ease` | Already matches `CopyButton` behaviour; add the draw and apply to `CodeBlock` too, so the two copy implementations match (today there are two) |
| Output line resolve | each line `opacity` 0 to 1 and `translateY` 4 px to 0, staggered 60 ms, runs once per page view | 120 ms per line | `--ease` | Total under 450 ms for 6 lines; instant under reduced motion |
| Verdict chip arrival | none beyond the line resolve | n/a | n/a | Colour is never the only signal (word remains) |
| Scroll reveal | opacity and y 12 px (down from 24), once, `margin: -60px`; use for section blocks only, never for the hero or any text above the fold | 200 ms (down from 400) | `--ease` | Current `reveal.ts` uses 24 px and the MotionConfig 0.4 s; both read slow against the references (120 to 200 ms) |
| Scroll-driven sticky story (provenance diagrams, desktop only) | CSS `position: sticky` with `IntersectionObserver` setting `data-step`; diagram parts switch by opacity | 200 ms | `--ease` | No scroll-hijacking, no pinned container height tricks; falls back to stacked static diagrams when reduced motion is on or width under 768 px (matches existing `usePinned`) |
| Route transition (View Transitions API) | `<Link viewTransition>` (react-router 7.18 supports it) for all internal links; CSS below | root old 120 ms fade out; root new 200 ms fade in with 6 px rise | `--ease` | Supported browsers only; others get the current instant swap. Header has `view-transition-name: site-header` and `animation: none` on its group, so it never flickers. Nav marker has `view-transition-name: nav-marker` on the current link only, so it glides |
| Route loading | no word "Loading" within the first 150 ms: delay the fallback with `useDeferredValue` or a CSS `animation-delay: 150ms` + `opacity: 0` start; skeleton uses the real page hero height | fallback fades in after 150 ms | `--ease` | Combine with prefetch (below) so the fallback is rarely shown |
| Prefetch | `onPointerEnter` and `onFocus` on header and footer links call `PAGE_BY_PATH[path].preload()` (already exported as `preloadRouteForPath`) | n/a | n/a | Cuts the visible gap to near zero on desktop; on touch use `onTouchStart` |
| Mobile menu | scrim (`background: hsl(var(--background) / .8)`, 200 ms fade), panel slides from top 8 px and fades; inert background, body scroll locked | 200 ms in, 120 ms out | `--ease` | Fixes X.5; keep the existing focus trap and Escape handling |
| Theme change | `transition: background-color, color, border-color` on `html` for 200 ms only while toggling (class added for 250 ms) | 200 ms | `--ease` | Avoids permanent transitions on everything |
| Dialogs and menus (Resources) | opacity and translateY 4 px | 120 ms | `--ease` | |

**Reduced-motion behaviour** (must be implemented in CSS, not only in framer):

```css
@media (prefers-reduced-motion: reduce) {
  *,*::before,*::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
  ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; }
}
```

and `document.startViewTransition` is not called at all when `matchMedia('(prefers-reduced-motion: reduce)').matches` (the prototype does this). Output lines and tabs appear instantly; the sticky story becomes a static stack.

**Layout shift**: tab panels share one fixed minimum height per snippet set (the four package-manager commands have equal height); the output block reserves its 6-line height before it fills (the prototype uses `min-height: 176px`); fallbacks keep `min-h-screen`. View transitions do not change layout.

**CSP**: nothing here needs a script from outside, inline script or `unsafe-eval`. The View Transitions CSS is in the stylesheet; `startViewTransition` is called from bundled code.

### 3.5 Install and first-run flow

A single component `InstallSteps` used on home, `/developers#install`, `/provenance#quickstart` and `/access`, in three steps:

1. **Install**: tabbed (npm, pnpm, yarn, bun). `role=tablist`, arrow keys, Home and End, roving `tabindex`; tab choice stored in `localStorage` in try/catch and shared across the page set; copy button with a stable accessible name ("Copy install command"), 44 px target, live region outside the button. Commands: `npm i -D @rendercheck/sdk`, `pnpm add -D @rendercheck/sdk`, `yarn add -D @rendercheck/sdk`, `bun add -d @rendercheck/sdk`. Below: "Or run once without installing: `npx @rendercheck/sdk ...`".
2. **Verify it works**: a command (`npx @rendercheck/sdk provenance photo.png`), a "Run sample" control that plays a stored sample report line by line (honest label: "Sample output. Your file will give its own report"), and a "What you should see" legend: `outcome`, `conclusive: false`, exit code 0.
3. **Next**: two buttons, "Read what each field means" and "Add it to CI", appearing (200 ms) after step 2 completes. `/access` redirect lands on this component with its notice.

The sample is the same text the package test regenerates (site-home-positioning requirement), imported from the shared module that the hero already uses; this keeps the "no hand-typed copy" rule. If a downloadable synthetic image is added (2.5), mark it synthetic and put it in `public/demo/`.

Prototype: `proto/install-and-transition.html` (section 4). It demonstrates tabs, copy feedback, the Verify step, the persistent header, the nav marker gliding, and a 120 / 200 ms View Transition, in a single file with no network.

### 3.6 Proof pattern

One reusable `ProofPanel` with four slots, used wherever a claim is made:

- **Live CLI output** (the report, coloured by the existing tokenizer which only colours fixed vocabulary), with the exact command above it and exit code below.
- **Schema line**: "Validates against `provenance-report.v1.schema.json`" with a link to `/schemas/provenance-report.v1.schema.json` and a copy of one validating command. Render as a small status row with a tick glyph that is `aria-hidden` and a text label "Valid" only if the check actually ran in the test that generated the sample (build-time flag); otherwise show the link without the word.
- **Diff headline**: `headline: lost | survived | changed | nothing_to_compare` (use the exact names in the package) rendered as a three-line panel: original outcome, processed outcome, headline. Colour carries the verdict; the word is always present (existing rule).
- **Provenance line**: "Generated by the package test at build" with the version from the build module. No "verified" wording; no "not AI" wording.

Copy rules for the pattern: say "claims", "reports", "reads"; never "detected", "verified", "authentic"; no counts, no "first", no "only".

### 3.7 Nav and footer refinements (summary)

- Header: shared active marker; install split control with package-manager menu; prefetch on hover and focus; mobile menu scrim and animation; move GitHub out of the Resources group on mobile.
- Footer: re-order Product; add Stability policy and JSON Schemas under Trust; version line; keep no social profile, no response promise.
- 404: honest and local to the product: H1 "Page not found", one line, actions "Docs", "Provenance", "Home", and a read-only list of the real routes; keep one main; serve with real 404 status if the platform allows (see 6.1).
- Labels: Docs, Provenance, Product, Changelog consistently in nav, breadcrumb, title and H1.

---

## 4. Prototype

File: `/private/tmp/claude-501/-Users-anushkaparthiban/ec2fae37-f4fa-4dd1-88fa-f423297bb847/scratchpad/review/design/d2/proto/install-and-transition.html` (single file, no CDN, no web fonts, system font stack, about 12 KB).

What it demonstrates and what Playwright confirmed:

- Tabbed package-manager snippet with a sliding indicator, arrow-key navigation, persisted choice. Copy wrote `pnpm add -D @rendercheck/sdk` to the clipboard; the copy control stayed one button with one accessible name; the live region said "Copied to clipboard".
- Verify step: six report lines resolve 60 ms apart; the "next" actions fade in after it completes. Under `prefers-reduced-motion: reduce` all six lines were visible 80 ms after the click.
- Route transition between Install, Provenance and Docs with `document.startViewTransition` (Chromium supports it; the code falls back to an instant swap elsewhere and when reduced motion is on). Header persists; the active nav marker is a shared element that glides in 200 ms; root content cross-fades 120 ms out, 200 ms in with a 6 px rise. A mid-transition capture at 70 ms shows the new page content and the old page ghosting out while the marker travels.
- Focus moves to the new page heading after each route change (`tabindex=-1` focus with `preventScroll`), the document title updates.
- 0 controls under 44 px at 1440 and at 390; no horizontal overflow at 390; no console errors; dark theme works.

Screenshots in `proto/`: `01-desktop-initial.png`, `02-desktop-copied.png`, `03-desktop-run-mid.png`, `04-desktop-verified.png`, `05-desktop-transition-mid.png`, `06-desktop-provenance.png`, `07-mobile-dark-full.png`.

Limits of the prototype: the report is a fixed illustrative sample (labelled as such on the page); it does not read from the package. The View Transition is same-document; production uses `<Link viewTransition>` in react-router 7.

---

## 5. Prioritised implementation outline

Each item names the files and the tests. Everything must keep `npm run check:copy`, no em dashes, one `main`, CLS under 0.1, 44 px and 24 px targets, and the strict CSP.

### P0: remove seams (small, high impact)

1. **Use router links everywhere** (finding 1.5). Replace `<a href="/developers|/provenance|/about|/contact">` with `Link` in `components/home/HomepageMinimalPremium.tsx` and any similar in `HomeSections.tsx`, `HeroStage.tsx`. Test: a Vitest scan that fails on `<a href="/` inside `components/home` and `pages` (internal link must be `Link`); e2e that clicking Read the docs does not reload (`page.on('load')` count stays 1).
2. **Prefetch route code on hover and focus** (X.1). `components/shell/Header.tsx`, `Footer.tsx`: call `preloadRouteForPath` on `onPointerEnter` and `onFocus`. Test: Playwright asserts that after hovering "Docs" the chunk request has fired before click.
3. **Delay the fallback** (X.1). `components/ui/RouteFallback.tsx`: render the "Loading" status with a 150 ms CSS delay (`animation-delay`, starts at opacity 0). Keep `min-h-screen`. Test: existing fallback-layout spec plus a unit test that the node has `data-route-fallback` and the delayed class.
4. **Label consistency** (2.6, 5.4, 3.4). `pages/Developers.tsx` breadcrumb and title align on "Docs"; `pages/Contact.tsx` title brand fixed. Test: extend `e2e/quality.spec.ts` to assert the header label, breadcrumb and H1 share a name for `/developers`, and that no `<title>` contains "TextFromImage".
5. **Home CTA and hero command**: make "Try the CLI" copy and reveal a one-line "Copied. Paste it in a terminal" status (live region outside the button) in addition to the scroll; wrap or horizontally scroll the hero command at 390 without breaking inside a word (use `overflow-x: auto; white-space: pre` with the existing edge fade). Test: spec for clipboard content and for no mid-word wrap at 390 (command text fully in one line box).

### P1: the transition system and install flow

6. **View Transitions** (3.4). `components/shell/AppShell.tsx` and `Header.tsx`: `viewTransition` on every internal `Link`; CSS in `index.css`: `::view-transition-old/new(root)` using `var(--duration-fast)` and `var(--duration-base)`, `site-header` name, `nav-marker` name, reduced-motion block. Tests: a CSS scan asserting the reduced-motion block names the view-transition pseudo-elements; an e2e that sets `reducedMotion: 'reduce'` and asserts `document.startViewTransition` is not called (spy); layout-shift spec still below 0.1 on `/`, `/provenance`, `/developers` after navigation by click, not only after cold load.
7. **Shared active marker** (X.2). `Header.tsx`: replace the underline decoration with an absolutely positioned marker element carrying `view-transition-name: nav-marker`, one per page; keep `aria-current`. Test: existing header spec (links exactly as listed) plus a check that exactly one element has the name.
8. **`InstallSteps` component** (3.5). New `components/ui/InstallSteps.tsx` built on `CodeBlock` (no second code block: site-design-system says pages must not define their own); tabs with roving tabindex; shared state via a tiny `utils/packageManager.ts` using try/catch storage; used in `Developers.tsx#install`, `Provenance.tsx#quickstart`, `Access.tsx` and home hero. Tests: Vitest (arrow keys, persistence with storage throwing, copy name stable, live region outside button); e2e at 390 (targets 44 px, no overflow); the existing copy-announcement spec runs against it.
9. **Unify copy components**. `CopyButton` (`ScrollKit.tsx`) and the copy in `CodeBlock.tsx` are two implementations with different visuals. Make `CodeBlock` use one shared `CopyControl` with the draw animation. Test: both specs stay green; add a scan that only one component calls `navigator.clipboard.writeText`.
10. **Mobile menu takeover** (X.5). `Header.tsx`: scrim, 200 ms animation, `inert` on `main` and footer while open, `overflow: hidden` on body, GitHub separated from Resources. Tests: focus-trap spec stays; add an assertion that `main` has `inert` when the menu is open and that all items remain 44 px.

### P2: proof and storyboards

11. **`ProofPanel`** (3.6): `components/ui/ProofPanel.tsx`, fed by the shared sample module so no hand-typed output; used on home beat 2, provenance beat 2 and 5. Tests: existing "sample equals Provenance page text" test extended to the new component; copy scan stays clean.
12. **Provenance reorder** (3.3): hero command becomes single-file; diff moves to beat 3; annotated output (definition list, focus and hover). Test: a11y spec for the annotation list; `check:copy`; the three-diagram spec keeps passing.
13. **Home trim** (3.2): merge duplicated limits and proof statements; move author block to About; keep every spec requirement (two proofs directly after calls to action, exactly two CTAs, limits strip, pipelines section, proof section facts). Test: update `site-home-positioning` scenarios only where order changes; page-height smoke (informational, not gating).
14. **Trust surface** (3.1): add "Stability policy" and "JSON Schemas" to the Trust column of the footer and a short "Checks you can run" section to `/security` (command and link per row). Tests: footer column spec; copy check.
15. **404** (X.3, X.4): rewrite `pages/NotFound.tsx` (Docs, Provenance, Home, route list). Test: no "Image to Text" or "Oops" on the page; one main. The HTTP status needs a platform decision: Vercel serves `_shell.html` via a catch-all rewrite, so a true 404 requires listing known routes in `vercel.json` rewrites (a build-time generated list from the router, as the sitemap already does) and letting everything else fall through to a static `404.html`. Test: e2e `request.get('/does-not-exist')` returns 404 on the preview and every sitemap route returns 200.
16. **Scroll-driven sticky diagrams** on `/provenance` (desktop only, behind `usePinned`). Last, since it is the most expensive and least necessary.

### Explicit non-goals

No third-party scripts, fonts or requests; no WebGL, Lottie or video; no looping animation; no parallax; no testimonials, logos, counts, adoption numbers, speed claims or "first"/"only"; no "verified", "authentic", "detected" or "not AI" about images; no em dashes. The references that use those devices (Stripe gradients, Linear and Cursor videos, Superhuman speed claims, Bun's "used by" row) are deliberately not copied.

---

## 6. Open questions for the owner

1. Is a real HTTP 404 worth a build-time route list in `vercel.json` (P2 item 15)? It is the only item with a hosting trade-off.
2. May the install control in the header become a split control with a package-manager menu? It keeps the header item list in the spec, but changes the control's shape.
3. Should the author block stay on the home page? It is the most personal element and the only one with a photo; the spec does not require it on home.
4. Is a downloadable synthetic sample image acceptable (finding 2.5)? It would turn time to first success on Provenance from "find an image" to one command.
5. The visible maintainer email on `/security` and `/privacy-policy` is the owner's call; flagged only.

## 7. What was not verified

- Footer markup was read from source, not exercised for every link.
- Safari and Firefox behaviour of View Transitions was not run (Firefox shipped same-document support late; the fallback path is the instant swap, which is today's behaviour).
- Reference sites' behaviour is as served on 2026-12-28 to a headless Chromium without cookies; A/B variants may differ.
- CLS under route transitions was measured only for cold loads on the live site; the new transition CSS must be re-measured after implementation (test listed in P1 item 6).
