# Tasks

## 1. Tests first

- [x] 1.1 Add `src/test/siteReleaseContent.spec.tsx` for the eleven new scenarios, and make the count in `siteContentAccuracyTraceability.spec.ts` a floor. Verify: each new test fails against the current pages.

## 2. Pages

- [x] 2.1 Developers: state card, Cypress statement, references links, exit codes, untrusted text note, usage log. Scenarios: State card is current, Retired hosted API card is gone, Compatibility statement matches the package, Developers links the references, Exit codes are documented, Agents are told OCR text is untrusted. Verify: the six pass.
- [x] 2.2 Security and Developers usage-log text. Scenario: Usage log matches behaviour. Verify: passes.
- [x] 2.3 Provenance links. Scenario: Provenance links the schemas and policy. Verify: passes.
- [x] 2.4 Product and About additions. Scenarios: Product page covers the shipped surfaces, About lists provenance. Verify: both pass.
- [x] 2.5 `llms.txt`. Scenario: llms.txt versions are current. Verify: passes.

## 3. Close

- [ ] 3.1 `openspec validate refresh-site-for-0-9 --strict`, site tests, `npm run check:copy`, build, one pull request, deploy, check the live pages, archive.
