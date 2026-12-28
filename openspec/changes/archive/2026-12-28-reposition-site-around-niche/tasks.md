# Tasks

Paths are under the repository root. In every group, write the failing test for each named scenario before the change that satisfies it. Test titles are `"<capability>: <Scenario name>"` with the capability as written in the spec, as literal quoted strings so the traceability helper can read them. After each group `npm test` and `npm run check:copy` must pass, and the group is committed on its own (conventional, lowercase, atomic, no em dashes). Nothing in this change edits `packages/rendercheck/src` or the tool and legal pages.

## 1. Traceability and the home spec

- [x] 1.1 Add `src/test/homePositioning.spec.ts` and `src/test/homePositioningTraceability.spec.ts` (same helper as `siteRedesignTraceability.spec.ts`). The first renders the home page and reads package files; the second asserts that every scenario in the two delta specs has a test. Scenarios: all 14 under `site-home-positioning` and the 4 under `site-structure`. Verify: each fails now for the right reason (old hero text, old section, old nav order).

## 2. Header

- [x] 2.1 Change the header and mobile menu to Product, Provenance, Docs, Changelog, Resources, GitHub and the install control; Resources lists Playwright, Cypress, Verification debt and Labs. Update `src/test/shell.spec.tsx`. Scenarios: Header items, Resources menu, Mobile menu matches. Verify: the three scenarios pass and the focus and target-size tests in `src/test/shell.spec.tsx` still pass.

## 3. Hero

- [x] 3.1 Rewrite `HeroStage` with the headline, supporting line, the two proofs and the two calls to action. The provenance panel reads `src/content/provenance-samples.json`. Scenarios: Hero names both products, Hero shows a failing assertion, Hero shows a real provenance report, Hero calls to action. Verify: the four scenarios pass; `site-samples.spec.ts` in the package still passes.
- [ ] 3.2 Check the hero at 1440 and 375 pixels with `node scripts/measure-site.mjs --routes / --widths 375,1440`: zero layout shift, no horizontal overflow, no control under 24 px. Verify: the output is in the pull request.

## 4. Pipelines, proof and limits

- [x] 4.1 Replace the browser OCR section in `HomepageMinimalPremium` with Built for pipelines, and remove the OCR hooks, history drawer and dropzone imports it no longer uses. Scenarios: Pipelines section content, Pipelines facts match the package, No browser tool on the home page. Verify: the three scenarios pass; build size of the home chunk is recorded before and after.
- [x] 4.2 Rewrite the facts strip, trust list and proof ledger around checkable proof with a link for each item. Scenarios: Proof items are checkable, Build attestation claim is backed, No browser-only or adoption claims. Verify: the three scenarios pass and `node scripts/check-claims.mjs` passes.
- [x] 4.3 Add the What it will not claim strip. Scenarios: Limits strip content, Provenance wording. Verify: the two scenarios pass.

## 5. Metadata and the browser tool test

- [x] 5.1 Update the title, description, social descriptions and structured data in `index.html`, `src/seo` usage on the home page and `src/structuredData.tsx`. Scenario: Title matches hero. Verify: the scenario passes and `src/test/developerPositioning.spec.ts` still passes.
- [x] 5.2 Move the end-to-end test that drives the browser tool from `/` to the tool's own page (`/image-to-text`), keeping its no-off-origin-request assertions. Scenario: Browser tool stays on its own page. Verify: `npx playwright test e2e/smoke.spec.ts` passes.
- [x] 5.3 Run `npm run check:copy`, scan the home text for em dashes, and run the copy scenarios. Scenario: Copy check passes. Verify: all pass.

## 6. Review and close

- [x] 6.1 Independent read-only review: open the home page at both sizes, check every scenario and every claim against the package and the repository, and list anything that reads as generated, unbacked or off-niche. Verify: findings are fixed or listed with a reason.
- [x] 6.2 Run `openspec validate reposition-site-around-niche --strict`, `npm test`, `npm run check:copy`, `npm run build`, then open one pull request. Verify: all CI checks pass.
- [x] 6.3 After merge: a path-filtered deploy can skip, so run the production deploy manually if the run was skipped, confirm the live home page shows the new hero, then archive with `openspec archive reposition-site-around-niche --yes` in its own small pull request. Verify: `site-home-positioning` exists in `openspec/specs` and the live page matches.
