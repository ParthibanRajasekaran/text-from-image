# Design

## Context

The site is a React app (`router.tsx`, `pages/`, `components/shell/Header.tsx` and `Footer.tsx`). `pages/Developers.tsx` already holds a long reference page with an "For AI agents" section that mentions provenance in two paragraphs. Pages are lazy routes wrapped in `EnterpriseLayout` and set metadata with `useSEO`. `npm run check:copy` bans em dashes and a list of unsupported claims. Earlier assessments found that provenance is invisible on the site, that nothing shows sample output from the tool, and that the integrator contracts (exit codes, JSON fields, limits) are only in the README.

## Goals / Non-Goals

**Goals:**

- One page a developer can read in two minutes and decide whether to embed the tool.
- Output on the page that cannot drift from the tool.
- Wording that matches the tool's own honesty rules.

**Non-Goals:**

- No change to the packages, no JSON Schema file, no stability policy, no hosted demo, no header redesign.

## Decisions

### 1. A new route, not more text on the Developers page

`/provenance` is a lazy route like the others, with `EnterpriseLayout`, `useSEO` and a `TechArticle` block. The Developers page keeps its short paragraph and gains one link. Why: the Developers page is already long (eight sections) and mixes OCR and provenance. A page of its own can be linked from search results, the registry listing and the README. Alternative: a long new section on `/developers`. Rejected because it deepens the "two products on one page" problem.

### 2. Sample output comes from a data file that a package test regenerates

`src/content/provenance-samples.json` holds the exact text and JSON for a read and a diff of two fixture images (a PNG with a ComfyUI prompt chunk, and the same image with the metadata removed). The page imports it. A test in `packages/rendercheck/__tests__/` builds the two images with the existing builders, runs the command in process with the existing helper, and compares text and JSON with the data file. Why: honest output is the product's whole point, and a hand-edited sample would be the one place the site could lie. The test is in the package because the builders and the runner are there. Alternative: run the CLI at site build time. Rejected: it couples the site build to the package build and slows it.

### 3. Page content is written once in the page and checked by tests

Section headings, quickstart commands, exit-code sentences and limits are plain text in `pages/Provenance.tsx`. Tests render the page and check the requirements of the spec. The numeric limits are checked against the constants exported by `@rendercheck/sdk/provenance` where they exist (so a changed limit fails the test), and against the spec text otherwise.

### 4. The quickstart commands are parsed by the real CLI

A test extracts each command line shown in the quickstart and runs its argument handling in process (no file read: it uses the parse step only, or fixture files). Why: a command with a typo would be a credibility problem on a page about correctness.

### 5. Navigation: add one item, trim nothing

The header gets `Provenance` after `Developers`. The footer Developers column gets a `Provenance` link. The home page developer section gets one link beside "Read the docs". Trimming the header (SDK, Labs, Access) is a separate decision with its own risk, so it is left out.

### 6. Copy rules are tested, not trusted

A test scans the rendered page text for the claim words of the spec, for a percentage next to a word like "confidence" or "accuracy", for em dashes, and for any year-and-month date other than the release dates stated in the CHANGELOG. Quoted tool output that says what the tool never says (for example the prohibited-uses sentence) is allowed because it comes from the data file.

### 7. No script, no tracking, no network

The page adds no analytics, no third-party script, no remote font or image. A copy button uses the existing component.

## Risks / Trade-offs

- **The page becomes stale when the tool changes.** The sample test catches output drift; the limits test catches changed numbers. Prose can still go stale, so the page states the version it describes (0.8.0) and the CHANGELOG remains the source of truth.
- **Header gets longer.** One more item. Accepted for now and recorded as a follow-up.
- **Search copy tempts superlatives.** The claim-word test and the spec forbid them. The honest limits are the positioning.
- **The sample uses a ComfyUI chunk, which is the easiest case.** The page says so and links to the README for the C2PA and XMP cases rather than implying coverage it has not demonstrated.
