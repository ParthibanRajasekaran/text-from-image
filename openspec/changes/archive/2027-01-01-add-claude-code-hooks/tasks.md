## 1. Tests first

- [x] 1.1 Add `src/test/claudeHooks.spec.ts` with `change-safety-gates: Protected edit refused`, `Maintainer edit allowed`, `Ordinary edit allowed`, `Findings block the stop once` and `No base, no block`

## 2. Implementation

- [x] 2.1 Add `.claude/hooks/lib.mjs`, `protect-paths.mjs`, `stop-check.mjs` and `.claude/settings.json`
- [x] 2.2 Make the hooks and their test protected paths; document them and their limits in `AGENTS.md`

## 3. Verification

- [x] 3.1 Mutation-check the hook logic
- [x] 3.2 Run the hook scripts end to end on this checkout
- [x] 3.3 `openspec validate add-claude-code-hooks --strict` and the guard tests
