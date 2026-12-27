# Tasks

Paths are under the repository root. In every group, write the failing test for each named scenario before the implementation. Test titles are `"<capability>: <Scenario name>"`. After each group the site must build, `npm test` and `npm run check:copy` must pass, and the group is committed on its own (conventional, lowercase, atomic). Before group 2, capture screenshots of eight routes (home, provenance, developers, rendercheck, security, about, labs, changelog) at 1440 and 375 px for the before and after comparison.

## 1. Baseline and measurement

- [x] 1.1 Add a repeatable script that measures layout shift, `main` landmark count, control sizes and horizontal overflow on a list of routes at 375 and 1440 px, and record the current numbers. Verify: the script reproduces the reported shift on the Provenance route or states that it cannot, in which case the shift tasks below are adjusted and the reviewer is told.
- [x] 1.2 Add the traceability test for this change (strict, three capabilities) using the existing helper. Verify: it lists every scenario as uncovered now and passes after group 8.

## 2. Tokens and shared components

- [x] 2.1 Add the type, spacing, radius, signal, status, code and motion tokens to `index.css` and `tailwind.config.js`; remove the global `section` margin, the looping animations and unused font declarations. Scenarios: Type scale defined, Radii limited, No looping animation, Reduced motion respected, No unused fonts. Verify: token tests read the files; a planted looping animation fails the scan.
- [x] 2.2 Contrast tests for token pairs in both themes; darken the pending-status text colour. Scenarios: Token pairs meet contrast, Pending text colour is dark enough. Verify: a planted low-contrast pair fails.
- [x] 2.3 Rebuild `CodeBlock` (output variant, scroll cue, 44 px copy control, stable name, live region outside the button) and add the output tokenizer. Scenarios: Scroll cue present, Copy control size, Stable name, Live region outside the button, Verdict words coloured, Untrusted text left plain. Verify: unit tests; the tokenizer test proves the joined text equals the input for every sample in `src/content/provenance-samples.json`.
- [ ] 2.4 Add `PageHero`, `Card`, `RouteFallback` and the build-time version module. Scenarios: Hero on docs pages (component level), Fallback keeps layout, Version from the build. Verify: render tests; the version test equals `packages/rendercheck/package.json`.

## 3. Landmarks, shell and layout shift

- [ ] 3.1 One `main` per page: remove the inner role from `EnterpriseLayout` and the redundant role from `AppShell`. Scenario: Single main on every route. Verify: a test renders every route in `ROUTES` and counts landmarks.
- [ ] 3.2 Fix the footer layout shift by the cause found in 1.1, and use `RouteFallback` in every Suspense. Scenarios: Shift below threshold, No page overflow. Verify: the measurement script shows total shift below 0.1 on home, provenance and developers at both sizes; the e2e check asserts it.
- [ ] 3.3 Target sizes and focus: header copy control, footer link spacing, scroll margin for sticky header. Scenarios: Header copy control size, Footer link spacing, Focus not obscured. Verify: e2e measurements and a tab-through check.

## 4. Move pages onto the system

- [ ] 4.1 Rebuild `/provenance` and `/developers` on `PageHero`, `Card` and the shared `CodeBlock`; delete their local `Block` and pill-button copies; show the output variant for sample output. Scenarios: Hero on docs pages, No local code blocks, No arbitrary text sizes in pages. Verify: the existing `provenance-site-page` tests and the sample-integrity package test still pass unchanged.
- [ ] 4.1a Add the three architecture diagrams to `/provenance` (load the `artifact-diagramming` skill first; inline SVG with title, description and text alternative; theme tokens for colour). Scenarios: Three diagrams present, Diagrams state only real behaviour, Diagrams fit small screens. Verify: tests parse the SVG and compare labels with an allow-list tied to exported names (`untrusted_data`, `conclusive`, the four outcomes, the four headlines, the three surfaces); overflow measured at 375 px; the evaluator checks each arrow against the code.
- [ ] 4.2 Move the remaining pages' headings, cards and buttons onto the shared components and the type scale. Verify: the arbitrary-size scan passes with an allow-list that is reviewed and shorter than the starting count; screenshots attached.
- [ ] 4.3 Home: align `index.html` title and description with the hero, add the one-line mention of reading AI claims in metadata, fix the small destructive glyph. Scenarios: Title matches hero, Destructive glyph. Verify: tests read `index.html` and the glyph attribute or contrast.

## 5. Structure

- [ ] 5.1 New header and mobile menu with the Resources menu. Scenarios: Header items, Resources menu, Mobile menu matches. Verify: render tests at both widths; keyboard test opens and closes the menu.
- [ ] 5.2 New footer with the four columns, License, Contributing, Code of Conduct and Support text; remove the personal profile link. Scenarios: Footer columns, No personal profile link, Support makes no response promise. Verify: footer tests; links resolve to existing routes or repository files.
- [ ] 5.3 Merge duplicates: `/access` redirect notice to the install section of Docs, `/rendercheck` as an overview. Scenarios: Access redirects, Overview does not duplicate reference. Verify: render tests; the install section anchor exists in `/developers`.
- [ ] 5.4 Hide case studies and strip the third-party name. Scenarios: Case studies hidden, No third party named. Verify: tests read the route metadata, the sitemap and the page text.
- [ ] 5.5 Changelog from the package changelog at build time; remove the roadmap and the old package name. Scenarios: Changelog matches the package, No roadmap or old name. Verify: test compares the newest entry with `packages/rendercheck/CHANGELOG.md`.
- [ ] 5.6 Regenerate the sitemap, `llms.txt` and the e2e route list for the new structure. Scenario: Sitemap lists live routes. Verify: a test resolves every sitemap entry against the router.

## 6. Quality details

- [ ] 6.1 JSON-LD `headline` and `author` on Provenance and Developers; preload the code font on code routes. Scenario: JSON-LD fields. Verify: tests parse the blocks and the built HTML.
- [ ] 6.2 Copy and claims pass over every changed file. Scenarios: Copy check passes, No trust badges. Verify: `npm run check:copy` passes; the badge scan fails on a planted "SOC 2".

## 7. Final checks

- [ ] 7.1 Run the full check set. Verify: root `npm test`, lint on touched files (no new problems against main), `npm run check:copy`, `npm run build`, package tests, `openspec validate redesign-site-enterprise --strict`, and CI jobs `build-and-test`, `e2e` and `rendercheck-sdk`.
- [ ] 7.2 Independent review by a read-only evaluator, then a second one for visual quality. Verify: the first opens every route at both sizes, runs the measurement script, checks each scenario and each claim, and lists anything the site now says that the product does not do; the second scores before and after screenshots against the token spec. Findings are fixed or answered in writing.
- [ ] 7.3 Merge after green CI, confirm the live site, then archive with `openspec archive redesign-site-enterprise`. Verify: the main specs exist and the traceability tests pass.
