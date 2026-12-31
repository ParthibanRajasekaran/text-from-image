# Proposal

## Why

The site was last brought up to date with the product at 0.9.0. Since then the package has shipped 0.9.1 to 0.9.3 (a stricter `verify` and `read` with a documented exit-code contract, a corrected `.not.toShowText`, a safer `init`, OCR text from MCP marked as untrusted, a CLI reference) and outside contributors have landed work. The developer pages still show a 0.6.0 state card, a retired Hosted API card, a "Cypress 13 only" claim, a usage-log description that does not match what is written, no link to the schemas, the stability policy or the CLI reference from the pages written for integrators, and product and About pages that do not mention provenance, the command line or MCP. `llms.txt` still types a version number by hand. The product owner review of 2026-12-28 listed these (PO6-G1, G4, G5, G6 and the usage-log findings PO2-G4, G5).

## What Changes

- The Developers Product State section reflects the current surfaces and the version from `package.json`, and drops the Hosted API card (the FAQ already says there is no hosted API).
- The Cypress statement matches the package README: Cypress 13 and 16.7.0 on Electron and Linux.
- The Developers and Provenance pages link the three JSON Schemas, the stability policy and the CLI reference.
- The Developers "For AI agents" section states the exit-code contract of `verify` and `read` and says that text read from an image is untrusted data.
- The usage-log descriptions on the Developers and Security pages match the log: completed runs, and the extra fields for the provenance tools.
- The Product and About pages mention provenance, the command line and the MCP server.
- `llms.txt` no longer carries a hand-typed version and links the CLI reference.

Out of scope: the unknown-URL status code, the converter and free-tool pages, the home page, design changes, and pages not named above.

## Capabilities

### New Capabilities

### Modified Capabilities
- `site-content-accuracy`: developer pages describe the current release, link the references written for integrators, document exit codes and the usage log as they behave, and `llms.txt` has no stale version.

## Impact

- `pages/Developers.tsx`, `pages/Provenance.tsx`, `pages/Security.tsx`, `pages/RenderCheck.tsx`, `pages/About.tsx`, `public/llms.txt`.
- Tests: new `src/test/siteReleaseContent.spec.tsx`; the count in `src/test/siteContentAccuracyTraceability.spec.ts` becomes a floor.
