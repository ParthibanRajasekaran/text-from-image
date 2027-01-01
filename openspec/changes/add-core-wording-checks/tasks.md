## 1. Tests first

- [x] 1.1 Add `packages/rendercheck/__tests__/core-wording.spec.ts` with `change-safety-gates: Banned word in source text`, `Source text is honest`, `Failure messages are honest` and `Failure kinds are a closed list`

## 2. Verification

- [x] 2.1 Mutate a core message, a CLI message and a provenance literal to include a banned word and confirm the test fails; add a fifth failure kind and confirm the test fails
- [x] 2.2 Run the package suite and `openspec validate add-core-wording-checks --strict`
