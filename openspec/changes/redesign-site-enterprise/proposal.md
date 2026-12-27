# Proposal

## Why

Three independent read-only reviews of getrendercheck.com (visual design system, information architecture and credibility, accessibility and performance) found one pattern: the content is honest and precise, but the site is built and structured like several small projects. Code blocks come in two designs, type sizes are chosen per page, docs pages open like converted READMEs, there are 27 routes with duplicate and orphan pages, the header has five overlapping items, the changelog is stale and names a retired package, two pages carry two `main` landmarks, and the shared footer causes a large layout shift on every shell route. None of this is a content problem. All of it makes the product look less dependable than it is, which matters because the tool is meant to be embedded by other teams.

This change makes the site look and behave like one product, without adding any claim the product cannot back.

## What Changes

- **Design system.** One type scale, one spacing scale, three radii, one signal colour, one code-block component with an output variant and verdict colouring, one `PageHero`, one `Card`, one route fallback that keeps the layout. Pages stop hand-rolling code blocks, pill buttons and heading sizes.
- **Structure.** Header becomes Product, Docs, Provenance, Resources, GitHub and the install pill. `Access` is removed and redirects to the install section of Docs. `/rendercheck` becomes a short overview and all reference stays in `/developers`. Labs, the guides and the verification-debt pages move under Resources. The footer gains License, Security disclosure, Contributing, Code of Conduct and Support, and loses the personal LinkedIn link.
- **Trust fixes.** `/case-studies` is hidden (noindex, removed from the sitemap) and the third-party name is removed until permission is on record. The changelog page stops showing stale entries and the dropped roadmap, and points to the package changelog as the source of truth. Version numbers on pages come from `package.json` at build time. The page title and description on the home page match the hero.
- **Accessibility and performance.** One `main` landmark per page, a stable copy-button announcement, a header copy button that meets the 44 px target, a visible scroll cue on code blocks, the footer layout shift removed, one failing contrast pair fixed, `headline` and `author` added to JSON-LD, the unused font declarations removed and the code font preloaded.
- **Copy rules stay.** No em dashes, no invented testimonials, logos, customer or install counts, no certification, SLA or uptime claims, no confidence score for provenance, no "first", "only", "real" or "authentic" claims. `npm run check:copy` passes at every step.
- Out of scope: new product features, any change to `packages/rendercheck`, per-route Open Graph images, the JSON Schema and stability policy (separate change `add-report-schemas`, whose link will be added to the footer and the provenance page when it ships), a hosted demo, a rebrand, new illustration or photography, and any new analytics or third-party script.

## Capabilities

### New Capabilities

- `site-design-system`: the tokens and shared components every page uses, and the rules that keep pages from drifting from them.
- `site-structure`: the navigation, the footer, which routes exist, which redirect, which are hidden, and which pages must not carry stale or unbacked content.
- `site-quality`: accessibility and performance requirements that are measured in tests or in the browser.

### Modified Capabilities

None. `provenance-site-page` keeps its requirements; the page is rebuilt on the new components and its tests must still pass.

## Impact

- Edited: `index.css`, `tailwind.config.js`, `components/ui/*`, `components/shell/*`, `components/layouts/*`, `router.tsx`, most files in `pages/`, `public/sitemap.xml`, `public/llms.txt`, `index.html`, `e2e/quality.spec.ts`, and tests in `src/test`.
- New: `components/ui/PageHero.tsx`, `Card.tsx`, `RouteFallback.tsx`, a build-time version module, tests for tokens, structure and quality.
- No new runtime dependency. A syntax highlighter is not added; output colouring is done with a small fixed tokenizer for the report formats only.
- Risk: this is a wide change. It is split into groups that each leave the site working, are verified on their own, and are merged as one PR only after all groups and the independent review pass.
