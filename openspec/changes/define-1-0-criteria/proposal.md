# Proposal

## Why

The package is at 0.9.1 and the site and README say developer beta, but nothing written says what would let the label go. That leaves the status a feeling, not a decision. Today the stability policy covers only the provenance commands and tools; the Playwright and Cypress matchers and the `verify` and `read` commands, which most users install the package for, carry no stability promise, the tested compatibility matrix is narrow (Cypress 13 and 16.7.0 on Electron and Linux), OCR accuracy limits and languages are only partly stated, and no real adoption is on record. A precise, checkable definition of 1.0 turns "beta" into a plan and keeps the label honest in both directions.

## What Changes

- A written 1.0 readiness definition, `docs/1.0-readiness.md`, with one checklist item per criterion and a link to the evidence for each item that is met.
- The public status line is made precise and identical on the README, the package README, the home page status section and the header badge tooltip: version 0.x, which surfaces are stable, which can still change.
- A test keeps the status wording consistent across those places and keeps the checklist honest: an item marked met must link to a file that exists.
- No change to package behaviour and no change to the version. Dropping the beta label is a later release decision made against the checklist.

## Capabilities

### New Capabilities
- `release-readiness`: the criteria for removing the developer beta label, where they are written, and how the public status wording stays consistent with them.

### Modified Capabilities

## Impact

- `docs/1.0-readiness.md` (new), `README.md`, `packages/rendercheck/README.md`, `components/home/HomepageMinimalPremium.tsx` (status section), `components/shell/Header.tsx` (badge title), `docs/README.md`.
- Tests: a new `src/test/releaseReadiness.spec.ts` and its traceability test.
- Inputs still to come: the product owner assessments of every feature (gaps against acceptance criteria) will set the final list of criteria before the tasks start.
