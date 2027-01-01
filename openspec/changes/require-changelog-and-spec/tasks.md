## 1. Tests first

- [x] 1.1 Add `change-safety-gates: Source changed without changelog`, `Source changed without spec`, `Complete change passes` and `Tests and other paths are exempt` to `src/test/diffGuards.spec.ts`

## 2. Implementation

- [x] 2.1 Add the two rules to `checkDiff` using the changed file list
- [x] 2.2 Update `AGENTS.md` and the pull request template wording

## 3. Verification

- [x] 3.1 Mutation-check both rules
- [x] 3.2 Run the new rules over recent merged pull requests and list any that would have needed a label
- [x] 3.3 `openspec validate require-changelog-and-spec --strict` and the root guard tests
