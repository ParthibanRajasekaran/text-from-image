## 1. Tests first

- [x] 1.1 Add `src/test/prDescription.spec.ts` with `change-safety-gates: Empty description`, `No scope ticked`, `Scope misses the files`, `Extra scope is allowed`, `Tests imply no scope`, `Dependency bot is exempt` and `Summary written`

## 2. Implementation

- [x] 2.1 Add `scripts/guards/pr-rules.mjs` and `scripts/check-pr-description.mjs`
- [x] 2.2 Replace `.github/pull_request_template.md` with the scoped template
- [x] 2.3 Add the step to `.github/workflows/guards.yml` (description through `env` only, runs when the base has the script, `edited` trigger) and make the new files protected paths
- [x] 2.4 Document the check in `AGENTS.md`

## 3. Verification

- [x] 3.1 Mutation-check the rules (ten mutations, two gaps found and closed)
- [x] 3.2 Run the script on the template text and on a real branch, lint the workflow with actionlint
- [x] 3.3 `openspec validate add-scoped-pr-template --strict` and the guard tests
