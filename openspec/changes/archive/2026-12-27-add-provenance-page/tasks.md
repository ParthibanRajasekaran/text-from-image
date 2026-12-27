# Tasks

Paths are under the repository root unless stated. In every group, write the failing test for each named scenario before the implementation. Scenarios belong to the capability `provenance-site-page`. Test titles are `"provenance-site-page: <Scenario name>"`.

## 1. Sample output

- [x] 1.1 Add `src/content/provenance-samples.json` and a package test that regenerates it. Scenario: Samples match the tool. Verify: the test builds the two fixture images with the existing builders, runs `provenance` and `provenance diff` in process (text and `--json`), and fails when any character of the data file differs; a deliberate edit of the data file makes it fail (mutation check recorded).

## 2. The page

- [x] 2.1 Add `pages/Provenance.tsx` with the sections in order, metadata, JSON-LD and the lazy route in `router.tsx` (`ROUTES.PROVENANCE`). Scenarios: Page renders, Page metadata, Section order, Lazy route. Verify: render tests with the router, as in `integrationPages.spec.tsx`.
- [x] 2.2 Write the quickstart and the sample-output sections. Scenarios: Quickstart content, Commands exist, Page shows the samples. Verify: tests read the rendered text, and each command line shown is run through the package's argument handling.
- [x] 2.3 Write the embedding, trust and limits sections. Scenarios: Exit codes stated, Fields and tools named, Limits stated, Never says not AI. Verify: tests check each statement and compare the numeric limits with the exported constants of `@rendercheck/sdk/provenance`.
- [x] 2.4 Accessibility and copy rules. Scenarios: Landmarks and code blocks, Claim words absent, Site copy check passes. Verify: the page passes the same a11y test pattern as the Developers page, the claim scan test fails on a deliberately bad sentence, and `npm run check:copy` passes.

## 3. Links

- [x] 3.1 Link the page from the header, footer, home page, Developers page, `public/sitemap.xml`, `public/llms.txt` and the quality e2e route list. Scenario: Links to the page. Verify: tests read each file and find the link; the footer test for the Developers column still passes; `npm run build` passes.

## 4. Final checks

- [x] 4.1 Run the full check set. Verify: `npm test` and `npm run lint` on touched files at the root, `npm run test` in `packages/rendercheck`, `npm run check:copy`, `npm run build`, `openspec validate add-provenance-page --strict`, and the CI jobs `build-and-test`, `e2e` and `rendercheck-sdk` pass.
- [x] 4.2 Independent review of the live preview. Verify: a read-only reviewer opens the built page (desktop and 375 px wide), checks every claim against the tool, runs each shown command, and lists anything the page says that the tool does not do; findings are fixed or answered in writing.
- [x] 4.3 Merge, then archive with `openspec archive add-provenance-page`. Verify: the main spec `provenance-site-page` exists and the traceability tests still pass.
