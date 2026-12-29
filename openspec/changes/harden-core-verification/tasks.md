# Tasks

Paths are under `packages/rendercheck`. In every group, write the failing test for each named scenario first. Test titles are `"core-verification: <Scenario name>"` as literal quoted strings. After each group `npm test` (in the package) passes and the group is committed on its own (conventional, lowercase, atomic, no em dashes).

## 1. Tests first

- [ ] 1.1 Add `__tests__/core-verification.spec.ts` and a traceability test with the same helper as the provenance specs. Scenarios: all twelve. Verify: each fails now for the right reason.

## 2. Bad input is an error

- [ ] 2.1 `recognize` decodes first and rejects with `RenderCheck:` messages; the worker gets an `errorHandler`; the CLI maps these to exit 2; MCP returns an error and survives. Scenarios: Corrupt image is exit 2, MCP survives bad input. Verify: both pass.
- [ ] 2.2 `loadImage` uses `loadFile` and `loadBase64`; `DATA_URI` accepts parameters; both inputs is an error. Scenarios: Both inputs rejected, Data URL with a parameter, Non-regular file. Verify: all three pass and the provenance suite still passes.

## 3. Options

- [ ] 3.1 Validate thresholds and regions in the library; intersect regions; CLI exit 2. Scenarios: Bad threshold is exit 2, Oversize region is clamped, Outside region is an error. Verify: all three pass.

## 4. Absence

- [ ] 4.1 Add `found` to the report, use it in the negative matcher, give the matcher's screenshot a timeout. Scenarios: Faint text still counts as shown, Hidden element passes absence. Verify: both pass against the fixtures and a Playwright page.

## 5. Language data and piping

- [ ] 5.1 Check the traineddata file before creating the worker. Scenario: Missing traineddata. Verify: passes with the process alive.
- [ ] 5.2 Stop calling `process.exit` after writing to stdout. Scenario: Large output through a pipe. Verify: a test pipes a report larger than 64 KiB and counts the bytes.

## 6. Close

- [ ] 6.1 Update the README and `STABILITY.md` exit-code wording and the changelog (Fixed). Verify: docs tests pass.
- [ ] 6.2 Run `openspec validate harden-core-verification --strict`, the package tests and the site tests, then open one pull request. Verify: all CI checks pass.
- [ ] 6.3 After merge, release 0.9.2 with the usual tag flow (user approval needed for the tag) and archive the change in its own pull request.
