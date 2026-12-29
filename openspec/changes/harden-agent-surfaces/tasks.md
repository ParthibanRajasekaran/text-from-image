# Tasks

Package paths are under `packages/rendercheck`. Write the failing test for each scenario first. Titles are `"<capability>: <Scenario name>"` as literal quoted strings.

## 1. Tests first

- [x] 1.1 Add package tests for `agent-integration` and the two `core-verification` scenarios, site tests for the two `site-quality` scenarios, and traceability tests. Scenarios: all ten. Verify: each fails for the right reason on the previous main.

## 2. init

- [x] 2.1 Fix marker matching and the non-object server list. Scenarios: Stray marker keeps user content, Re-running changes nothing, Malformed server list is skipped. Verify: all pass.

## 3. MCP

- [x] 3.1 Raise the buffer, report transport errors, exit non-zero. Scenarios: Large request is answered, Overflow is reported. Verify: both pass against the real stdio server.
- [x] 3.2 Add the notice and the description text; update the tool snapshot. Scenario: OCR results carry a notice. Verify: passes.

## 4. Core

- [x] 4.1 Bound the diff. Scenario: Long mismatch stays bounded. Verify: passes, and existing diff tests are unchanged.
- [x] 4.2 One error prefix. Scenario: Single prefix. Verify: passes.

## 5. Site

- [x] 5.1 Theme colours on the debt score and the step numbers. Scenarios: Debt score answers are readable, Step numbers are readable. Verify: both pass; contrast tests still pass.

## 6. Close

- [ ] 6.1 `openspec validate harden-agent-surfaces --strict`, package and site tests, `npm run check:copy`, one pull request. Verify: all CI checks pass.
- [ ] 6.2 After merge, deploy the site, archive the change, release the next patch with the maintainer's go-ahead.
