## 1. Tests first

- [x] 1.1 Add `src/test/diffGuards.spec.ts` with tests titled `change-safety-gates: Skipped test added`, `Tests removed`, `Floor lowered`, `Bare lint suppression`, `Harmless change passes`, `One rule approved`, `Workflow edited`, `Ordinary file edited` and `Rules file present`

## 2. Implementation

- [x] 2.1 Add `scripts/guards/diff-rules.mjs` (`checkDiff`, `checkProtectedPaths`) and the two scripts `check-diff-guards.mjs` and `check-protected-paths.mjs`
- [x] 2.2 Add `.github/workflows/guards.yml` (runs from the base branch, reads the diff only)
- [x] 2.3 Add `AGENTS.md`, `CLAUDE.md` and `.github/copilot-instructions.md`

## 3. Verification

- [x] 3.1 Mutation check: each rule's test fails when the rule is broken
- [x] 3.2 Run the root suite, `npm run check:copy`, eslint on changed files and `openspec validate add-change-safety-gates --strict`
- [x] 3.3 List the GitHub settings for the maintainer (required check, approvals on protected paths, tag protection, environments)
