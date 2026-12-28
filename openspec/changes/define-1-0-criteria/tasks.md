# Tasks

Paths are under the repository root. In every group, write the failing test for each named scenario before the change that satisfies it. Test titles are `"release-readiness: <Scenario name>"` as literal quoted strings. After each group `npm test` and `npm run check:copy` must pass, and the group is committed on its own (conventional, lowercase, atomic, no em dashes). No package source changes.

## 1. Tests first

- [ ] 1.1 Add `src/test/releaseReadiness.spec.ts` and `src/test/releaseReadinessTraceability.spec.ts` (same helper as the other traceability tests). Scenarios: all seven under `release-readiness`. Verify: each fails now for the right reason (missing document, missing constant).

## 2. The definition

- [ ] 2.1 Settle the final criteria with the maintainer after the product owner assessments (`docs/prd`), then write `docs/1.0-readiness.md` with the checklist, state and evidence per item, and link it from `docs/README.md`. Scenarios: Readiness document exists, Met items have evidence, Required criteria present, No invented evidence. Verify: the four scenarios pass.

## 3. One status line

- [ ] 3.1 Add the shared status wording as one exported constant, use it in the home status section and the header badge tooltip, and write the same facts into `README.md` and `packages/rendercheck/README.md`. Scenarios: Status wording is consistent, Label follows the checklist. Verify: both scenarios pass and the existing header and home tests still pass.

## 4. Close

- [ ] 4.1 Run `openspec validate define-1-0-criteria --strict`, `npm test`, `npm run check:copy`, then open one pull request. Verify: all CI checks pass.
- [ ] 4.2 After merge, archive with `openspec archive define-1-0-criteria --yes` in its own small pull request. Verify: `release-readiness` exists in `openspec/specs`.
