# Design

## Decisions

1. **Tokens first, pages second.** Group 2 adds tokens and shared components and changes no page. Pages are moved onto them in later groups. This keeps each step small and lets a test fail when a page bypasses a token.
2. **Type scale (px/line height, weight):** display 56/60 600, h1 40/44 600, h2 28/34 600, h3 20/28 600, body 16/26 400, small 14/22, eyebrow 12/16 uppercase with 0.08em tracking, code 13/24. Tracking -0.03em on display and h1, -0.02em on h2. Fonts: the existing system stack for text and JetBrains Mono for code; the unused Inter declarations are removed.
3. **Spacing:** 8 px base with steps 4, 8, 12, 16, 24, 32, 48, 64, 96. Section gap 96 on desktop and 64 on mobile. Container 1120, prose 68ch. The global `section` margin is removed so spacing comes from one place.
4. **Radius:** 8 for inputs, chips and code, 12 for cards, full for buttons and badges only. No other radii in shared components.
5. **Colour:** the neutral palette and the AA-calibrated muted text stay. One signal colour (hue 221) is added for links, focus, primary actions, the active navigation marker and the verdict chip, with a dark-mode tint. Status colours get text-safe variants at AA. The pending-status orange is darkened when used for text.
6. **One code primitive.** `CodeBlock` gains a `variant="output"` (muted prompt, comment colour, verdict colour), `maxHeight`, `wrap`, a right-edge fade when it can scroll, a 44 px copy target and a stable accessible name. Pages delete their local `Block` components. The tokenizer knows only the report formats (`outcome:`, `headline:`, the four outcomes and four headlines, `#` comments) and is a pure function with tests. It colours words, never text from user files, and never decides a verdict.
7. **PageHero** takes eyebrow, title, lead, up to two actions and an optional code sample. Provenance and Developers adopt it first. The hero never shows a version typed by hand; it reads the build-time version.
8. **Route fallback** renders inside the layout with the same container and a fixed minimum height, so the footer does not jump while a lazy chunk loads.
9. **Navigation.** Header: Product (`/rendercheck`), Docs (`/developers`), Provenance, Resources (menu: Playwright, Cypress, Verification debt, Labs, Changelog), GitHub, install pill. The free browser OCR remains reachable from the home page and the footer. Removed routes redirect with a client route that renders a short notice and a link, because the site is static and cannot send a server 301; the sitemap lists only the target.
10. **Footer columns:** Product, Docs, Trust (Security, Vulnerability disclosure, Privacy, Terms, Support), Project (About, Contact, GitHub, License, Contributing, Code of Conduct). Support states best effort through GitHub issues with no response-time promise. The disclosure text promises only what the maintainer commits to.
11. **Hidden is not deleted.** `/case-studies` stays routable with `noindex`, is removed from the sitemap and navigation, and loses the third-party name. Restoring it later is a content change only.
12. **Changelog.** The page lists the entries of the package changelog read at build time and says it is the source of truth. The dropped roadmap list is removed, not restated.
13. **Layout shift.** The cause is the footer being rendered by the prerender and remounted at hydration. The fix is chosen by measurement: first confirm CLS with a repeatable script, then make server and client markup equal or hold the footer until the route resolves. The target is CLS under 0.1 on the routes tested.
14. **Landmarks.** `AppShell` owns the single `main`. `EnterpriseLayout` renders a `div` without a role. A test counts landmarks on every route.
15. **Measurement in tests.** Contrast of token pairs is computed from the tokens in a unit test. Landmark count, heading outline, target sizes and horizontal overflow are checked in the e2e suite on desktop and a 375 px viewport. Layout shift is measured in e2e with a threshold.

## Risks

- Width of the change. Mitigation: group checkpoints, a full test run after each group, and an independent evaluator at the end that opens every route at two sizes.
- Moving pages onto new components can alter copy or break existing tests. Mitigation: existing tests are not weakened; a failing test is fixed in the code unless it asserts removed content, in which case the change names it in the task.
- Visual quality cannot be fully asserted by tests. Mitigation: screenshots of eight routes before and after at two sizes are attached to the review, and the evaluator scores them against the token spec.
- Over-claiming while polishing. Mitigation: the copy scan runs on every changed file, and no new statement about customers, certifications or accuracy is allowed.
