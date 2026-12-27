# Proposal

## Why

The provenance reader and the diff are released (0.7.0 and 0.8.0) and have a README, a CHANGELOG entry and one paragraph on the Developers page. A visitor to getrendercheck.com still cannot tell that this is a maintained, embeddable tool with honest limits: the home page is about OCR, the provenance work is a paragraph inside a long reference page, and nothing shows sample output from the tool. A developer deciding whether to put the tool in a CI job or an agent needs, in one place, what it prints, what the exit codes mean, what it refuses to claim and how to start. The site must say this without invented proof: no testimonials, no logos, no "first" or "only" claims.

## What Changes

- Add a page at `/provenance` for developers who want to embed the reader and the diff. Sections, in order: what it answers (and does not), a 60-second quickstart (command line, MCP config, library import), sample output for a read and for a diff, "Built to be embedded" (exit codes, JSON fields, `report_version`, MCP tools, the library export), "Why you can trust the verdict" (the four outcomes, `conclusive` always false, never says "not AI", offline, bounded limits, no signature validation), limits and links.
- Show sample output from the tool only. The sample text on the page comes from a data file, and a test in the package runs the real command on fixture images and compares the output with that file, so the page cannot drift from the tool.
- Link the page from the header (`Provenance`), the footer Developers column, the home page developer section, the Developers page agents section, `public/sitemap.xml` and `public/llms.txt`.
- Page metadata: title, description, canonical URL and a `TechArticle` JSON-LD block, as the other developer pages have.
- Keep the site rules: no em dashes, `npm run check:copy` passes, no certification or accuracy claims, no confidence score for provenance, no dates from the EU AI Act, no claim that an image is or is not AI.
- Out of scope: a published JSON Schema and a stability policy (separate change), `CLI.md` and `MCP.md` reference files, ROADMAP and GOVERNANCE files, archiving status documents, changing the disclosure e-mail address, renaming Labs and Access, a hosted demo that uploads files, and any change to the packages.

## Capabilities

### New Capabilities

- `provenance-site-page`: what the `/provenance` page must contain and must never say, how its sample output stays equal to the tool's own output, and where the site links to it.

### Modified Capabilities

None.

## Impact

- New: `pages/Provenance.tsx`, a data file with the sample output (`src/content/provenance-samples.json`), a route in `router.tsx`, and tests (page render, link checks, copy rules) plus one package test that regenerates the sample output.
- Edited: `components/shell/Header.tsx` and `Footer.tsx`, `components/home/HomepageMinimalPremium.tsx` (one link), `pages/Developers.tsx` (one link), `public/sitemap.xml`, `public/llms.txt`, `e2e/quality.spec.ts` (add the route).
- No new dependency, no network request from the page beyond what every page already does, no change to `packages/rendercheck` code or its published API.
- The header gains one item. The earlier assessment suggested trimming the header; that is left for a later change so this one stays small.
