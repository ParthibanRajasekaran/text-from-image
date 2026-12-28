# Proposal

## Why

The homepage still tells the story the product had before provenance: one hero about UI text, a browser OCR demo section and a proof block about images never leaving the browser. The part that sets RenderCheck apart, reading what an image file claims and saying so honestly, is one nav link. A developer or a reviewer landing on the site should see within one screen what the niche is: offline checks for AI-era output, for what a screen shows and what a file claims, with honest limits. The product is now at 0.9.1 with a CI gate, an MCP server, published schemas, a stability policy and signed releases, and the homepage mentions none of it.

## What Changes

- Homepage hero: a new headline and two proofs side by side, a failing `toShowText` assertion and a real `provenance` report (`ai_claim_in_metadata`, `conclusive: false`). Calls to action are Read the docs and Try the CLI (`npx @rendercheck/sdk provenance photo.png`). The "Try the browser OCR" call to action is removed.
- Homepage: the "Try it now, Browser OCR, no signup" section is replaced by a "Built for pipelines" section covering the CI gate with `--fail-on` and exit codes, the MCP server, the JSON Schemas and the stability policy.
- Homepage proof: the facts strip, trust list and proof ledger are rewritten around things a visitor can check: signed build attestations on npm releases, the MIT licence, the published schemas, and "the SDK makes no network calls". Browser-only claims ("images never leave the browser") are removed from the homepage.
- Homepage: a "What it will not claim" strip states the provenance limits.
- Header and mobile menu: Product, Provenance, Docs, Changelog, GitHub and the install control. Labs and Verification debt stay under Resources, which loses Changelog.
- Page title, meta and social descriptions follow the new hero.
- The end-to-end test that drives the browser tool on the homepage moves to the tool's own page.

Out of scope: removing or redirecting the converter pages, the sitemap, any new route, any package change, the tool pages and the legal pages.

## Capabilities

### New Capabilities
- `site-home-positioning`: what the homepage must show and must not claim: the two-proof hero, the pipelines section, the checkable proof, the will-not-claim strip and the calls to action.

### Modified Capabilities
- `site-structure`: the Lean header requirement (new item order, Changelog promoted out of Resources) and the Home metadata requirement (title and description follow the two-proof hero).

## Impact

- `components/home/HeroStage.tsx`, `components/home/HomepageMinimalPremium.tsx`, `components/home/HomeSections.tsx`, `components/home/ProofLedger.tsx`, `components/shell/Header.tsx`, `index.html`, `src/structuredData.tsx`.
- Tests: `src/test/shell.spec.tsx` (header items), `e2e/smoke.spec.ts` (browser tool test moves off the homepage), new `src/test/homePositioning.spec.ts` and its traceability test.
- No dependency, package, route or workflow changes. The guard test `src/test/developerPositioning.spec.ts` and `npm run check:copy` must keep passing.
