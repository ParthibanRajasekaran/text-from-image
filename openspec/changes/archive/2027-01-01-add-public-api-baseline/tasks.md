## 1. Tests first

- [x] 1.1 Add `packages/rendercheck/__tests__/api-baseline.spec.ts` with `change-safety-gates: Baseline matches`, `Export removed`, `Export added without baseline` and `Schema field dropped`
- [x] 1.2 Add `change-safety-gates: Baseline line removed` and `Baseline line added` to `src/test/diffGuards.spec.ts`

## 2. Implementation

- [x] 2.1 Add `packages/rendercheck/scripts/api-surface.mjs` and generate `api.baseline.json`
- [x] 2.2 Add the `api-baseline-shrunk` diff rule and make the baseline and the script protected paths
- [x] 2.3 Document the baseline in `AGENTS.md`

## 3. Verification

- [x] 3.1 Remove a real export and drop a real schema property by hand and confirm the script fails, then restore
- [x] 3.2 Mutation-check the new diff rule (both mutations caught)
- [x] 3.3 Run the package suite, the root guard tests and `openspec validate add-public-api-baseline --strict`
