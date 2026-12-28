# d3: Docs, trust and craft review of RenderCheck developer surfaces

Scope: read-only on the product repo (clone at `.../scratchpad/fix`, HEAD 7a4481e). Evidence and prototypes are under `.../scratchpad/review/design/d3/`:

- `shots/` live-site screenshots at 1440 and 390 (own-*.png, full-page variants, gh-readme, og-default)
- `refs/` reference screenshots (18 sites x 2 widths) and `refs/refs.json` (computed styles)
- `cli/cli-transcript.txt`, `cli/cli-verify.txt` real CLI output
- `prototype-docs.html` (self-contained, 0 external requests, built from `proto.tpl.html`), `proto-*.png` screenshots

No personal names or emails were sent to any outside service. External fetches were only to public reference pages and a package install of OFL font packages into the scratch folder.

---

## 1. References studied (18, with measured specifics)

Computed values come from Playwright at 1440 (refs.json); qualitative notes from screenshots at 1440 and 390 and two write-up fetches.

| # | Reference | URL | Specifics worth taking |
|---|---|---|---|
| 1 | Stripe docs | https://docs.stripe.com/payments/accept-a-payment | Three columns: left nav with group labels, 814 px prose at 16/26, right "On this page" with indented levels and "Optional" tags. Search with `/` key hint. `text-wrap: pretty` on prose and headings. Small utility row under the title (copy as Markdown, ask). Callout is a plain left rule, not a coloured box. |
| 2 | Vercel docs | https://vercel.com/docs | Geist Sans 16/28, h1 40/48 weight 450 with -2px tracking, `text-wrap: balance` on h1. `scroll-padding-top: 64px`. Tables: uppercase-free header, hairline rows, date column in Geist Mono tabular, topic as a small pill. Nav group labels are small and muted. |
| 3 | Linear docs | https://linear.app/docs | Inter Variable 15/24 body at -0.165px tracking, h1 40/44 weight 590. Dark mode is near-black with 1 px hairline cards, no shadows. Nav items carry a tiny icon. Sidebar bottom pins product switcher. |
| 4 | Resend docs | https://resend.com/docs/introduction | Page sits as a rounded white "sheet" on a grey ground. Page-level split button (copy page as Markdown plus menu). Theme switcher is a three-state segmented control (system, light, dark) at the foot of the nav. Active nav item is a filled pill. |
| 5 | Raycast | https://www.raycast.com/ | Hero 64/64 weight 600 -1.28px, `text-wrap: balance`. Terminal-ish line "Install via Homebrew" in mono under the primary action. Floating pill nav with hairline border. |
| 6 | Tailwind docs | https://tailwindcss.com/docs/installation/using-vite | Mono eyebrow in letter-spaced caps above h1. Numbered steps ("01 02 03") in the prose column with the terminal frame to the right. Terminal frame has a title bar ("Terminal", "vite.config.ts") and a copy icon only. Inner inset border on code. |
| 7 | Radix docs | https://www.radix-ui.com/primitives/docs/components/dialog | untitledSans 18/26 prose, 730 px column, h1 35/40 weight 500. Live demo over code with tabs (file names) and "Expand code" with a fade. Right column: "View source", "Report an issue", "ARIA design pattern", "View as Markdown". Check-mark feature list. |
| 8 | Shiki docs | https://shiki.style/guide/ | Left nav, `Cmd K` search, version switch, light/dark switch. Dual-theme via CSS variables (the technique recommended in section 4a). |
| 9 | Expressive Code | https://expressive-code.com/key-features/syntax-highlighting/ | Frames: `code` (file tab) and `terminal` (title). `mark`, `ins`, `del` line and text markers. Hanging indent on wrapped lines; copying keeps unwrapped lines. Aside callouts with icon, coloured left rule. Sidebar active item filled. 720 px column at 16/28. |
| 10 | Geist specimen | https://vercel.com/font | Giant glyph with metric guide lines labelled with numbers. Pill segmented control for family (Sans, Serif, Mono, Pixel). Specimen pages show weight axes, not marketing copy. Mono at 13/20. |
| 11 | Berkeley Mono / US Graphics | https://usgraphics.com/products/berkeley-mono | Dense, typographic page: Univers 14/21, tiny grid-aligned captions, tester with editable text, ligature and feature toggles. Licence is paid and per-seat, so not usable here. |
| 12 | Apple developer docs | https://developer.apple.com/documentation/swiftui | SF Pro Display h1 40/44 weight 700, SF Pro Text body 17/25 with -0.374px tracking (optical sizes tuned per size). Symbols, availability badges ("iOS 13.0+") beside every API. Collapsible hierarchical sidebar with filter box. |
| 13 | Observable Framework | https://observablehq.com/framework/getting-started | Inter body 16/24, 640 px measure (narrowest, most readable). Spline Sans Mono for headings gives character. Numbered "Contents". Aside callout in green tint with left rule. Sidebar with search `Cmd K`, collapsible groups, version in header. |
| 14 | Josh Comeau | https://www.joshwcomeau.com/css/interactive-guide-to-flexbox/ | Wotfard 18/27, 686 px measure, `text-wrap: pretty`, h1 `balance`. Table of contents with two levels and small caps heading. Dark mode toggle plus a sound toggle; "Last updated" date in the byline. Craft in interaction, not decoration. |
| 15 | Rauno Freiberg | https://rauno.me/ | Custom grotesque, tiny type, a lot of whitespace, hover details, keyboard hints. Proof that restraint reads as craft. |
| 16 | Astro docs | https://docs.astro.build/en/getting-started/ | 628 px prose at 16/28, `scroll-padding-top: 88px`, tabs for package managers, "Edit this page", previous and next cards at the foot. |
| 17 | Bun docs | https://bun.sh/docs | Martian Mono code at 13.5/20, scroll-padding 80 px, `text-wrap: balance` headings, strong brand voice. |
| 18 | MDN | https://developer.mozilla.org/en-US/docs/Web/CSS/text-wrap | Inter 16/24, JetBrains Mono code at 16/28 with radii only on the top, browser compat table with tick/cross glyphs, "Report a problem" and "View on GitHub" at the foot, language switcher. |

Write-ups consulted: Expressive Code "code component" page (frames, markers, wrap and copy behaviour) and Pagefind docs (static index, no server, built from generated HTML).

### Cross-cutting patterns (what the best sites share)

1. Prose measure 62 to 75 characters (628 to 814 px at 16 px). Ours on `/provenance` is about 700 px, good; `/changelog` is 686 px but sits left with an empty right half.
2. Body 16/26 to 16/28; h1 40/44 to 40/48 with -0.02 to -0.05em tracking; headings `text-wrap: balance`, paragraphs `text-wrap: pretty` (Stripe, Vercel, Comeau, Raycast, Observable all use at least one).
3. One family for UI, one mono; sizes differ by 1 to 3 px between prose and code, line height for code 1.5 to 1.75.
4. Code frames: a title (file name or "Terminal"), a copy icon, a single hairline, no heavy header. Tailwind, Expressive Code and Radix all label frames by file name.
5. Right-hand "On this page" with a visible active marker; left nav grouped with small uppercase labels; both sticky. Search is a button with a `/` or `Cmd K` hint, not an always-open input.
6. Page-footer kit: edit on GitHub, previous and next, last-updated or version.
7. Dark mode is near-black (#0a0a0a to #111) with hairlines, not grey cards with shadows. Selection colour is tinted to the signal hue.
8. Specimen pages and tables use tabular figures and mono for numbers (Vercel dates, Apple availability).
9. Callouts are quiet: left rule or a hairline card with a small icon, never a saturated fill (Observable and Expressive Code are the loudest and still tinted, not solid).
10. Details: keyboard hints (`/`, `Cmd K`), copy-as-Markdown, anchored headings with a hover glyph, `scroll-padding-top` equal to header plus 16 to 24.

---

## 2. Audit of our surfaces

Severity: S1 undermines credibility (looks unfinished or inconsistent), S2 visibly generic, S3 polish.

### Site pages (screenshots in `shots/`)

1. **S1, `/changelog` is a different page type.** No side navigation, no "On this page", right half of the 1440 viewport is empty; version headings are plain h2 with the date as a grey line below; "Fixed" and "Added" are h3 at nearly the same weight as the version. Compare `/developers` which has a right rail. (own-changelog-1440.png)
2. **S1, `/security` uses a third layout.** The side navigation is on the left inside the page, while Docs pages have it on the right; the content sits in a white card with a large radius; the tag "RC-SECURITY" in a grey box is unexplained jargon; "Version 2.0 . Effective 11 October 2026" is set in mono at a size that competes with the title. (own-security-1440.png)
3. **S1, no persistent docs navigation.** `/developers`, `/provenance`, `/rendercheck`, `/playwright-ocr-testing` and `/security` each carry their own page-level "On this page" but there is no site-level docs tree, no previous and next, no edit-on-GitHub link, no search. A visitor on `/provenance` cannot see that the reference lives on `/developers` except through the header "Docs" item.
4. **S2, hero code block is clipped and shows a "scroll" cue at first paint.** On `/developers` and `/provenance` the hero terminal truncates `--expect "T...` and `photo.png` at the frame edge, with a "scroll" label in the header. The first impression of the code surface is a clipped line. (own-developers-1440.png, own-provenance-1440.png)
5. **S2, hero h1 wraps to three lines with ragged rag.** "Image provenance for developers" sits in a narrow half column, breaking as "Image / provenance for / developers"; `text-wrap: balance` is not applied. h1 at 56/60 is larger than the references (40/44 to 40/48) for a docs page.
6. **S2, system font stack gives no typographic identity and differs by OS.** Body and headings use `-apple-system, ... 'Helvetica Neue', system-ui`. On a Mac this is SF; on Windows it is Segoe UI; on Linux whatever `system-ui` resolves to. The product therefore looks different (and unmeasured for line length) on every platform, and it does not match the Open Graph image, which is set in Inter. Only the mono (`JetBrains Mono Variable`) is self-hosted.
7. **S2, code is not syntax highlighted.** TypeScript and JSON blocks on `/developers` are single-colour (e.g. the Playwright and Cypress examples). Only report vocabulary in `variant="output"` is coloured. For a developer product this reads as a README dump, not a designed surface.
8. **S2, code frame header is heavy.** Every block has a 44 px header row with the language in grey mono, then a hairline, then 16 px padding before the first line, so a one-line command (the Quickstart in the hero) is 60 percent chrome. Tailwind and Expressive Code keep the title and copy on one slim row and let single-line commands collapse to a one-row frame with an inline copy icon.
9. **S2, long report lines are cut off, not wrapped.** In "Sample output" the `summary:` and `notice:` lines run past the frame and are faded out; the reader must scroll sideways to read the safety notice, which is the most important line of the report. The same information is shown wrapped nowhere. (crop-prov-b.png)
10. **S2, ligature in code.** `=>` renders as a single arrow glyph (JetBrains Mono ligature) in the Playwright example. Copy yields `=>` but the display differs from what the reader sees in their editor and can look like a rendering bug. Disable ligatures in documentation code.
11. **S2, "Quick info" card repeats a pattern three times with different spacing.** On `/developers` the label sits above the value in bold; on `/provenance` the label is muted regular. Card padding and radii differ (12 px vs 16 px visual). (own-developers vs own-provenance)
12. **S3, the grid backdrop shows through unevenly.** `PageBackdrop` draws a faint grid that ends with a visible cut about 120 px below the header (the grid is clearly clipped on the right at 1440). It reads as decoration on a docs page where the references use flat ground.
13. **S3, breadcrumb, eyebrow, version chip and h1 stack with four different vertical gaps** (see `/developers`: 24, 16, 20 px). A single rhythm token would settle it.
14. **S3, footer-of-page kit missing.** No "Edit this page", no "Last updated", no previous and next on any docs page.
15. **S3, heading anchors absent.** `h2` and `h3` have ids but no visible hover anchor or copy-link affordance, so sharing a section is guesswork.
16. **S3, empty and error states not designed.** `/this-does-not-exist` and a failed lazy route fall back to a generic state (RouteFallback). The 404 and error boundary pages do not carry the docs shell or a search.

### Social, icons

17. **S2, one Open Graph image for every route** (`/og/default.png`, 1200x630) with the line "Verify what AI-generated UI actually shows". It no longer matches the repositioned home hero (offline checks for what a screen shows and for what an image file claims) and is the same image for `/provenance`, `/security` and `/changelog`. (shots/og-default.png)
18. **S3, favicon system is thin.** SVG with `prefers-color-scheme`, a 32 px PNG, an ICO and an apple-touch icon exist, but no `manifest.webmanifest`, no maskable icon, and the pixel "R" is drawn at 64 px grid so it blurs at 16 px (4 px squares on a 64 grid become 4 px at 16, fine, but the corner brackets drop to 0.25 px).

### Repository

19. **S2, GitHub README has no visual identity.** Opening lines are three shields badges, then a heading, then a code fence with no language (the failure text is rendered as grey monospace with no distinction between expected, read and diff). No logo, no dark/light hero, no screenshot of the Action annotation. Both the repository root and the package README are long (93 and 513 lines) with no anchored contents list at the top of the package README.
20. **S3, repository root listing carries tooling folders** (`.agents/skills`, `.claude/skills`, `openspec`, `dataset`, `e2e`) above `packages/rendercheck`, which is the product. A visitor lands in an app repo, not a package repo. (shots/gh-readme-1440.png)

### CLI (cli/cli-transcript.txt)

21. **S1, error messages name the cause but give no next step.**
   - `rendercheck provenance nope.png` prints `rendercheck: cannot read file: ENOENT`. The file name is missing, the code is raw Node, there is no "check the path".
   - `rendercheck verify` prints `rendercheck: Usage: rendercheck verify <image>`. The prefix is duplicated and `--expect` (required) is not mentioned.
   - `rendercheck frobnicate` is good ("Run rendercheck --help") but does not suggest the nearest command.
22. **S2, `provenance --help` prints the whole global help**, including 12 lines of prose about exit codes, so command-level help is not command-level.
23. **S2, help text is dense and unaligned.** The usage column mixes two alignments (flags on the same line for `provenance`, description wrapped to column 38 for others), and the closing legal-style paragraph (about 9 lines) sits after the options with no heading. The first line is prefixed `rendercheck:` as if it were an error.
24. **S2, the report summary has no visual hierarchy.** `provenance photo.png` prints 9 lines of `key: value` text where the verdict (`outcome`) is not distinguishable from `notice` and `prohibited uses`; the 100 plus character summary and notice lines wrap in the terminal with no hanging indent. No colour when stdout is a TTY (colour is only applied on the website).
25. **S3, stderr and stdout mix at the end.** "Exit code 0 means a report was produced, not that the image passed any check." is useful but appears after the report as an undifferentiated line, and appears on every run until `--quiet`.
26. **S3, `verify` failure message is useful but blunt.** `FAIL  Expected to find text "[Total: $14.00 EUR]" but OCR read "[Total: €14.00]" (Confidence: 93%)` then `Diff: Total: [$]14.00[ EUR]  →  Total: [€]14.00[]`. The brackets mark changes but there is no colour and the diff line uses an arrow and brackets in one line; side-by-side `-`/`+` rows would be scannable.

### JSON report, Action

27. **S3, JSON report single vs diff are inconsistent.** The diff report has `report_type: provenance_comparison`; the single-file report prints `report_version` but no `report_type` (see `cli-transcript.txt`). Schemas exist under `public/schemas`; a `$schema` or `report_type` in both would make them self-describing.
28. **S3, GitHub Action annotation is functional and honest, but under-designed.** `annotate.mjs` writes `::error title=RenderCheck: <kind>` with the message and "Failing region on screen: x=, y=, WxH px". The summary table has six columns and long code cells, will wrap badly in the narrow Checks panel, and there is no verdict-first line (what failed in a sentence). The artifact is described as "screenshots with the failing text outlined in red" (red only, no label on the image).

---

## 3. Proposals

### (a) Type system and code-block system

**Font stack (self-hosted, OFL-1.1, licence-safe)**

| Role | Family | Source | Size (latin subset woff2) |
|---|---|---|---|
| UI and prose | Geist Variable | `@fontsource-variable/geist` (OFL-1.1) | 29.8 KB |
| Code and tables of numbers | Geist Mono Variable | `@fontsource-variable/geist-mono` (OFL-1.1) | 23.4 KB |

Total 53 KB (the current JetBrains Mono latin subset alone is 40 KB, so replacing it keeps the budget). Reason: one designed pair with matching x-height and weight axes, consistent on every OS, matches the cleanliness the owner wants without the "system font" look. Conservative alternative if Geist reads too close to one reference: Inter Variable (49 KB, OFL) plus the existing JetBrains Mono. Whichever is chosen, add `THIRD_PARTY_NOTICES.md` lines and ship the OFL text. Do not use Berkeley Mono (paid licence).

```css
:root{
  --font-sans:"Geist","Geist Fallback",system-ui,sans-serif;
  --font-mono:"Geist Mono","Geist Mono Fallback",ui-monospace,Menlo,monospace;
}
/* metric-matched fallbacks so font-display:swap does not shift layout (CLS < 0.1) */
@font-face{font-family:"Geist Fallback";src:local("Arial");size-adjust:104%;ascent-override:92%;descent-override:24%;line-gap-override:0%}
body{font-feature-settings:"ss01","cv11";font-optical-sizing:auto;text-rendering:optimizeLegibility}
pre,code{font-variant-ligatures:none;font-variant-numeric:tabular-nums}
```
Preload both woff2 on routes with code blocks (the site-quality spec already requires the code font preload). Fallback sizes above were tuned by eye in the prototype; measure with a layout-shift test before shipping.

**Scale (replaces the display 56/60 for docs pages; marketing home may keep `display`)**

| Token | Size / line height | Weight | Tracking | Use |
|---|---|---|---|---|
| `text-docs-h1` | 40/44 (2.5rem/1.1) | 620 | -0.035em | page title, `text-wrap: balance` |
| `text-lead` | 19/29.5 | 400 | 0 | lead paragraph, `max-width: 60ch`, `pretty` |
| `text-h2` | 28/34 | 600 | -0.025em | `margin-top: 64px` |
| `text-h3` | 20/26 | 600 | -0.015em | `margin-top: 32px` |
| `text-body` | 16/26 | 400 | 0 | prose, `max-width: 68ch` (about 700 px) |
| `text-small` | 14/22 | 400 | 0 | nav, table, callout |
| `text-eyebrow` | 12/12 mono caps | 500 | +0.04em | breadcrumb or section label |
| `text-code` | 13/22 (1.7) | 400 | 0 | blocks; inline code 0.875em |

Colour tokens are the existing ones (ink `#1d1d1f`, muted `#5e5e63` 5.9 to 1, signal `#1d4ed8` 6.2 to 1 on `#f5f5f7`). Dark ground `#0a0a0a`, surface `#131315`.

**Syntax theme ("RenderCheck Night"), always-dark block, every token verified against `--code-bg: #0e131a`**

| Token | Hex | Contrast |
|---|---|---|
| text | `#d5dce6` | 13.5 |
| comment, prompt, JSON key (output) | `#8a97a8` | 6.3 |
| keyword | `#c3a6ff` | 9.1 |
| string | `#9ad8a6` | 11.3 |
| function | `#7cb7ff` | 8.9 |
| number | `#f2b47a` | 10.3 |
| type | `#7fd6d6` | 11.1 |
| punctuation | `#a3aebd` | 8.3 |
| verdict good / bad / change | `#7ee2a0` / `#ff8f8f` / `#f5c36b` | 11.8 / 8.5 / 11.5 |
| flag | `#8fd0e0` | 10.9 |
| diff add / del row bg | `#12301f` / `#3a1620` | text on them 10.4 / 11.6; comment on add 4.8 |

Highlighting method: build-time Shiki (MIT) with a custom theme, output as `<span class="k">` classes (or CSS-variable dual theme) so the page ships no highlighter JS and works with `script-src 'self'` and `style-src 'self' 'unsafe-inline'`. Keep the existing rule that the output tokenizer never colours text from image metadata; Shiki is only for static docs code.

**Terminal frame component** (prototype: `.frame`, `.frame-h`, `.frame-f`)
- Header row 44 px: small prompt glyph, title (file name or "Terminal" or the command itself), copy control on the right (44 px target, stable accessible name, polite live region outside the button, as the spec requires).
- Body: `pre` at 13/22, no extra top padding beyond 16 px; `$ ` prompt is `user-select:none` so copy yields the bare command.
- Footer status line (new): exit code with a dot (green 0, red 1, neutral 2) plus one honest phrase ("a report was produced, not a pass", "with --fail-on lost", "offline"). This turns the exit-code contract into a visible, repeated cue.
- Wrapped report lines use a 2ch hanging indent (`padding-left:2ch; text-indent:-2ch`) so long `summary:` and `notice:` lines read in full; sideways scroll is kept only for JSON and code.
- Edge fade only when overflowing (already implemented in `CodeBlock`; keep).
- Single-line commands render as a one-row frame (title omitted, copy inline) to remove the 60 percent chrome of finding 8.

**Diff component** (prototype `.diff`): two rows `-` expected and `+` read on screen, gutter glyph plus background plus word-level `<em>` highlight on the differing characters; screen readers get "expected" and "read on screen" in visually hidden text so colour is not the only signal. Use it for `verify` failures on the site and as the model for CLI output (c).

**Tables**: 12 px uppercase column headers in muted caps with `scope="col"`, 12/16 px cell padding, hairline row rules, outer 12 px radius card, numeric columns mono with `tabular-nums`, first column `nowrap`, horizontal scroll inside the wrapper (not the page).

### (b) Docs layout

Prototype: `prototype-docs.html` (1440 light/dark, 390, search open, search empty).

```
header (56 px, sticky, blurred, Search docs [ / ], theme)
| left nav 248 | article, measure 68ch | on this page 200 |
```
- **Left nav** (>= 1024 px): sticky, own scroll with `overscroll-behavior: contain`, group labels 12 px caps muted, items 36 px high (44 px in the mobile drawer), active item is a tint plus a 2 px signal marker. Groups for the real routes: Start (Overview, Install), Provenance (Quickstart, Reading a report, Comparing two files, Exit codes), Screen checks (Playwright, Cypress, Command line), Trust (Security and limits, Changelog). One component, `DocsLayout`, replaces the three layouts in findings 1 to 3 and the card layout of `/security`.
- **Mobile**: nav becomes a `<details>` disclosure with 44 px rows (prototype `.mnav`); the existing `OnThisPage` disclosure stays below it.
- **On this page** (>= 1280 px): sticky, scrollspy sets `aria-current="location"`, 2 px marker; headings are `text-wrap: balance`. The existing `ScrollNav` can be reused; the change is placement and the spy threshold (30 percent of viewport).
- **Search, self-hosted, no third party.** Pagefind indexes built HTML, and this site is a client-rendered app shell (`/_shell.html` rewrite), so Pagefind would index an empty shell unless pages are prerendered. Recommended: a build script emits `public/search-index.json` from headings, anchors and the first 160 characters of each section (about 10 routes, a few KB), loaded lazily on first open with MiniSearch (MIT, about 7 KB gzip, `script-src 'self'` safe) or a 40-line prefix matcher. UI is a native `<dialog>` (focus trap, Esc, backdrop for free), opened by a button, `/` or `Ctrl/Cmd K`; results are `role=listbox`; the empty state names the query and suggests a command ("Try `provenance diff`"). No analytics events with query text.
- **Edit on GitHub, previous and next, last updated**: page-foot strip (prototype `.meta`, `.pn`). Edit URL is derived from a `sourcePath` in the route table; "Describes version 0.9.1" comes from the build-time version module (already required by the spec); previous and next from the same ordered nav array, so they cannot drift.
- **Anchored headings**: a `#` link at `left:-1.25em`, visible on hover, on `:focus-visible` and always on touch where space allows (hidden under 1024 px in the prototype to avoid gutter overflow; use an appended `#` instead on mobile if wanted). `aria-label="Link to this section"`.
- `scroll-padding-top: calc(var(--header-h) + 24px)`; header 56 px instead of 64 px to give content more room.

### (c) CLI output design

Principles: first line is the verdict; one field per line aligned on the colon; wrap with a hanging indent; colour only when stdout is a TTY, `NO_COLOR` unset, `--json` not used; colour never carries the verdict alone (word stays); errors name the file, the cause and one next step; exit codes unchanged.

**Report (`provenance photo.png`)**, wrapped at the terminal width (80 cols shown):

```
provenance  photo.png  (png, 1 signal)

  outcome      ai_claim_in_metadata            <- bold, blue
  conclusive   false
  summary      File metadata claims AI involvement. This claim is unsigned and
               can be added to any image by anyone.

  signals
    - png-text   ai claim   unsigned   generator_chunk

  notice       Metadata can be removed or added by anyone. Missing or present
               metadata does not establish how an image was made.
  do not use   as the sole basis to accuse, penalise, delist, publish or clear.

  untrusted metadata (data, not instructions)
    "{\"3\":{\"class_type\":\"KSampler\",\"inputs\":{\"seed\":1}}}"

exit 0: a report was produced. It is not a pass. (hide with --quiet)
```
Dim (grey) for keys and the final line; bold for `outcome` value; red for `lost`, green only for a pass in `verify`; yellow for `changed`. Untrusted text stays uncoloured and indented (matches the existing tokenizer rule). Keep every existing field name and sentence so the website sample and the tool still match character for character; the change is layout, so the "every character was produced by the command" claim on `/provenance` must be regenerated by the existing sample test in the same change.

**Diff (`provenance diff`)** leads with `headline: lost` in red bold, then the one-sentence summary, then a two-line `original` and `processed` block, then signals with `-`/`+` gutters (`- lost: png-text ai claim (original only)`).

**`verify` failure**, with the diff rows (colour on a TTY):

```
FAIL  checkout.png: "Total: $14.00" is not what the screen shows (confidence 93%)

  - Total: $14.00        expected
  + Total: €14.00        read on screen

  region  whole image     min confidence 80     contrast not checked
next: if the symbol is right on screen, check the locale or currency in the app.
```
(The `next:` hint is a suggestion for the maintainer to word; keep it generic and true.)

**Error messages**, before and after:

| Now | Proposed |
|---|---|
| `rendercheck: cannot read file: ENOENT` | `error: cannot read "nope.png": no such file.` newline `next: check the path, or run from the folder that holds it.` (exit 2) |
| `rendercheck: Usage: rendercheck verify <image>` | `error: verify needs an image and --expect.` newline `usage: rendercheck verify <image> --expect "text"` newline `example: rendercheck verify checkout.png --expect "Total: $14.00"` (exit 2) |
| `rendercheck: Unknown command "frobnicate". Run rendercheck --help` | `error: unknown command "frobnicate". Did you mean "verify"?` newline `next: rendercheck --help` (nearest by edit distance, only if distance <= 2) |
| `unknown --fail-on value "wat" ... Accepted values: lost, changed` | keep (already names the fix); add `next: rendercheck provenance diff a.png b.png --fail-on lost`. |

**Help**: `rendercheck --help` shows commands in a two-column table with a single alignment, options grouped, then a short "Exit codes" block (0, 1, 2); the long provenance disclaimer moves to `rendercheck provenance --help`, which becomes its own help. Drop the `rendercheck:` prefix on the first line. Footer line: `Docs: https://getrendercheck.com/developers`.

**JSON**: add `report_type: "provenance_report"` to the single-file report (additive, `report_version` unchanged) and a `$schema` pointer; keep `--json` free of any colour or footer.

**GitHub Action annotation and summary**: title `RenderCheck: text differs`, message `expected "Total: $14.00", read "Total: €14.00" (confidence 93%)` then `region x=120 y=340 200x40`. Job summary leads with one sentence ("2 assertions failed in 1 test file"), then a 4-column table (Test, Expected, Read, Where) with the region folded into Where, and a link to the artifact. Outline in the artifact image: add a small label tab above the red box ("expected: Total: $14.00") so the PNG stands alone when downloaded.

### (d) Social cards and favicon system

- **Per-route Open Graph images generated locally at build**: a build script renders an HTML template with Playwright (already installed in the build command) to `dist/og/<route>.png` 1200x630. Template: ground `#f5f5f7`, brand mark and "RenderCheck" top left, route eyebrow (mono caps: "PROVENANCE", "DOCS", "SECURITY AND LIMITS"), h1 in Geist 620 at 72/76 `balance`, one-line description, and a bottom row with the real command in a dark terminal chip (`$ npx @rendercheck/sdk provenance photo.png`) and the domain. Fonts embedded from the same woff2 files. Routes and strings come from the same table used by `useSEO` so cards cannot drift; `useSEO` gets `ogImage` derived from the path when none is given, with `og:image:alt` equal to the page title. Add a test that every indexable route has a file of 1200x630 and that the card text equals the route title.
- No adoption claims, counts, logos or testimonials on cards.
- **Favicon system**: keep `favicon.svg` (dark and light via media query) but redraw the mark on a 16 px grid so the corner brackets survive at 16 px (current 64 grid with 3 px bracket arms collapses). Provide `favicon.ico` (16, 32, 48), `apple-touch-icon` 180, `icon-192` and `icon-512` plus a maskable 512 with 20 percent safe zone, and `manifest.webmanifest` with `name`, `short_name`, `theme_color` `#f5f5f7`, `background_color`. `theme-color` meta in both schemes (`#f5f5f7`, `#0a0a0a`) using `media`.
- Per-route titles in the tab: "Provenance quickstart . RenderCheck" (title first, brand last, no em dash).

### (e) Trust surface: one "Security and limits" pattern

One component, `SecurityLimits`, three rows with fixed labels so a reader learns it once: **Where it runs**, **What it reads or sends**, **What it cannot say**; a footer link to `/security`. Prototype shows it under the Provenance sample output (`.limits`).

Data shape (single source, imported by every page, so wording cannot drift):

```ts
type LimitsRow = { label: 'Where it runs' | 'What it reads' | 'What it cannot say'; text: ReactNode };
export const LIMITS = {
  provenance: [
    ['Where it runs', 'On your machine. The file is read locally and nothing is sent.'],
    ['What it reads', 'File metadata: C2PA, XMP and IPTC, and PNG text chunks. It does not analyse pixels.'],
    ['What it cannot say', 'Metadata can be added or removed by anyone, so every report says conclusive: false. Missing metadata proves nothing.'],
  ],
  screenChecks: [
    ['Where it runs', 'On your machine, in your test runner. The OCR engine and language data load from your install.'],
    ['What it reads', 'The pixels of the screenshot you take. No API key.'],
    ['What it cannot say', 'OCR can misread text. Confidence and contrast are reported next to every result.'],
  ],
} as const;
```
Use it on `/provenance` (after Sample output, replacing ad-hoc "Limits" prose), `/developers` (under Install and under "For AI agents"), `/rendercheck`, `/playwright-ocr-testing` and the CLI `--help` footer (same three sentences). Every sentence must be sourced from `/security` or the spec; the copy check (site copy check script) already guards the banned claims. Never add certifications, SLAs, counts, logos or "trusted by". Test: a unit test asserts the component renders on the five routes, that the rows' text equals the data module, and that the page contains no em dash.

### (f) Craft details catalogue (low cost)

Already present in the repo (keep): focus ring in signal colour, `scroll-padding-top`, smooth scroll behind `prefers-reduced-motion: no-preference`, 44 px targets, no looping animation, sr-only live region for copy.

To add:

| Detail | CSS or markup | Cost |
|---|---|---|
| Selection colour tinted to signal | `::selection{background:var(--sel);color:inherit}` (`#bcd0ff` light, `#27407f` dark; ink on sel 10.9 to 1) | 1 line |
| `text-wrap: balance` on h1 to h3, `pretty` on p and li, lead | see prototype | 3 lines |
| Tabular numbers everywhere a number aligns | `font-variant-numeric: tabular-nums` on tables, chips, version labels, changelog dates, code | 1 line |
| No ligatures in code | `font-variant-ligatures:none` | 1 line |
| `scroll-padding-top` = header + 24 | exists at +16; raise to 24 so anchored headings breathe | 1 line |
| Heading anchors with hover glyph | `.anchor` (prototype) | small |
| Hanging indent on wrapped output | `padding-left:2ch;text-indent:-2ch` | 1 rule |
| `overscroll-behavior: contain` on sticky nav and dialog | | 2 lines |
| Native `<dialog>` for search and menu, `::backdrop` blur | | small |
| `color-scheme: light dark` meta and CSS | native form controls and scrollbars follow the theme | 1 line |
| `theme-color` per scheme | two meta tags with `media` | 2 lines |
| Keyboard hints as `kbd` chips (`/`, Ctrl K) | prototype `.kbd` | small |
| Sticky header with blur at 86 percent ground | `color-mix(in srgb, var(--bg) 86%, transparent)` plus `backdrop-filter` (fallback solid) | 3 lines |
| Active nav marker slides between items | `view-transition-name: nav-marker` on the active marker plus `@view-transition { navigation: auto }` for cross-document; wrap in `@media (prefers-reduced-motion: no-preference)`. The site is an SPA, so use `document.startViewTransition` in the router for same-document route changes, guarded by feature detection | medium |
| Copy confirmation swaps label "Copy" to "Copied" for 1.8 s while the live region speaks it | already specified; keep the button name stable | exists |
| Print stylesheet for docs pages | hide nav, ToC, header; show URLs after links | small |
| `:target` highlight of the linked heading | brief tint, `prefers-reduced-motion` safe | 3 lines |
| `hr` and card borders from one `--hair` token | removes the 12 vs 16 px drift in finding 11 | tokens |
| Inline code: no background fill heavier than 8 percent signal tint, `.875em`, no ligatures | prototype | 1 rule |
| 404 and error states inside the docs shell with search and the three most likely links | content, not decoration | small |
| `rel="noopener"` plus an arrow glyph on external links, `aria-label` states "opens GitHub" | | small |

---

## 4. Prototype

File: `/private/tmp/claude-501/-Users-anushkaparthiban/ec2fae37-f4fa-4dd1-88fa-f423297bb847/scratchpad/review/design/d3/prototype-docs.html` (104 KB, fonts embedded as data URIs; in production they would be two files under `/assets`).

What it demonstrates: sticky header, sticky left nav with grouped items and active marker, sticky ToC with scrollspy, breadcrumb plus eyebrow plus version chip, balanced h1, lead, anchored headings, terminal frame with prompt and copy, output frame with verdict colouring, hanging-indent wrapping and exit-code footer, highlighted TypeScript, diff component, exit-code table, "Security and limits" pattern, previous and next, edit link and version line, `Ctrl/Cmd K` or `/` search dialog with an empty state, dark theme (`#dark` in the URL), reduced-motion handling, 44 px targets.

Verification run (Playwright): both fonts load, 0 non-data requests, no horizontal overflow at 1440 or 390, copy control 44 px high.

Screenshots: `proto-light-1440.png`, `proto-dark-1440.png`, `proto-scrolled-1440.png`, `proto-mobile-390.png`, `proto-mobile-dark-390.png`, `proto-search-1440.png`, `proto-searchempty-1440.png`, `proto-light-1440-full.png`.

Known prototype gaps (not product requirements): the mobile menu disclosure needs top margin tuned; search results are a static list; "Edit on GitHub" and nav links are `#` placeholders.

---

## 5. Implementation outline (prioritised)

Constraints honoured: strict CSP (no inline scripts, no new origins; highlighting and search index built at build time; fonts and OG images are same-origin files), layout shift < 0.1 (metric-matched fallbacks, reserved heights for frames), 44 px targets, WCAG AA (all tokens above computed), reduced motion, no em dashes, no adoption claims.

**P0 (credibility, do first)**
1. `DocsLayout` + `docsNav.ts` (one ordered tree with `path`, `title`, `sourcePath`): left nav, right ToC, previous and next, edit link, version line. Migrate `/developers`, `/provenance`, `/rendercheck`, `/playwright-ocr-testing`, `/security`, `/changelog` onto it, retiring the card layout on `/security` and the empty-right changelog. Files: `components/layouts/DocsLayout.tsx` (new), `components/ui/ScrollNav.tsx`, `OnThisPage.tsx`, `pages/Developers.tsx`, `Provenance.tsx`, `RenderCheck.tsx`, `PlaywrightOcrTesting.tsx`, `Security.tsx`, `Changelog.tsx`, `router.tsx`. Tests: unit that every docs route renders `DocsLayout` once, one `main`, nav `aria-current` correct, previous/next derive from the array; e2e CLS < 0.1 at 375 and 1440 (existing); no horizontal overflow at 375.
2. CLI error messages and help (findings 21 to 24): `packages/rendercheck/src/cli/*`. Add file name and next step to every exit-2 message, per-command help, drop the redundant prefix. Tests: snapshot each message and its exit code in the CLI spec; assert `--json` stays free of any added text; assert the website sample test (`Every character below was produced by the command`) is regenerated when the report layout changes.
3. Syntax highlighting at build time and code frame polish (findings 4, 7 to 10): `components/ui/CodeBlock.tsx`, `utils/outputTokenizer.ts`, new `scripts/highlight.ts` (Shiki), `index.css` tokens. Keep spec tests (no local code blocks, 44 px copy, scroll cue, tokenizer never colours untrusted text). New tests: token contrast table (every pair >= 4.5 on `--code-bg` and on add/del backgrounds), `font-variant-ligatures: none` computed on `pre`, hanging indent on `.out` lines.

**P1 (identity)**
4. Replace system font and JetBrains Mono with Geist and Geist Mono; update `tailwind.config.js` `fontFamily`, `index.css` `@font-face` with fallbacks, preload on code routes, `THIRD_PARTY_NOTICES.md` and OFL files, `package.json` deps. Tests: existing "no unused fonts", new "fonts are same-origin files" and CLS check; visual check on Windows-like fallback (force fallback font and compare shift).
5. Docs h1 scale and rhythm tokens (`tailwind.config.js` `fontSize`, `PageHero`), `text-wrap` rules, selection colour, tabular numbers, anchors. Update the site-design-system spec scenarios in the same change (token file lists docs-h1, lead).
6. `SecurityLimits` component and `content/limits.ts`; place on five routes; replace ad-hoc limits prose. Tests as in (e), plus the site copy check.
7. Terminal frame exit-code footer and diff component as props of `CodeBlock` (`footer`, `variant="diff"`), keeping one component; spec says pages must not define their own.

**P2 (reach)**
8. Self-hosted search: `scripts/build-search-index.ts` writing `public/search-index.json`, `components/shell/SearchDialog.tsx` using `<dialog>`, MiniSearch lazy import; keyboard `/` and Ctrl/Cmd K; header item stays within the "lean header" spec (the search control is an icon button, not a new nav item, and the spec's ordered item list must be amended to allow it). Tests: dialog focus trap, Esc, empty state, no network request other than `/search-index.json`, 44 px target, no analytics of query text.
9. Per-route OG images: `scripts/build-og.ts` (Playwright from the build command), template HTML, `src/seo.tsx` default derives path; test that each sitemap route has a 1200x630 PNG and a matching `og:image:alt`.
10. Favicon redraw and `manifest.webmanifest`, dual `theme-color`.
11. Changelog presentation (version as sticky left rail on wide screens, dates tabular, section labels as small chips: Added, Changed, Fixed), still read from the package changelog at build time (spec: source of truth).

**P3 (surfaces outside the site)**
12. README: add a light/dark logo header, a terminal screenshot or fenced block with `text`/`diff` language, a three-line contents list at the top of the package README, and a screenshot of the Action annotation. Keep claims factual (no counts).
13. Action: verdict-first summary, four-column table, labelled outline in the artifact image (`packages/rendercheck/action/annotate.mjs`, with its existing unit tests for `escapeData`, `toAnnotation`, `summaryMarkdown`).
14. JSON: add `report_type` to the single-file report; extend `public/schemas` and the schema tests in provenance-report-schemas.
15. 404 and error boundary inside the docs shell (`pages/NotFound.tsx`, `RouteErrorBoundary.tsx`) with a search box and three real links.
16. Cross-document view transitions and `:target` highlight (progressive enhancement, behind `prefers-reduced-motion: no-preference`).

**Risks and notes**
- Changing the report layout of the CLI touches the "sample output equals the real command output" test and the published schemas' prose; do it in one change with the regenerated sample.
- The "lean header" and "single code block" specs need small amendments (search control; frame footer and diff variant) so the implementation does not fight the spec.
- Geist vs Inter is a taste call; the typographic gain comes from owning the font (consistency across OSes) more than from which family is chosen.
- Prototype colours and sizes were measured only in Chromium on macOS; check Firefox and Safari for `text-wrap`, `color-mix` and `<dialog>` (all supported in current versions; keep a solid fallback for `color-mix` on the header).
