## 1. Tests first

- [x] 1.1 Add `change-safety-gates: Token added`, `Secret file added`, `Local path added` and `Personal email added` to `src/test/diffGuards.spec.ts`
- [x] 1.2 Add `src/test/agentsFile.spec.ts` with `change-safety-gates: Rules file too long`, `Rules file names a missing path` and `Scoped rules present`

- [x] 1.3 Add tests titled `change-safety-gates: Path with spaces`, `Header-like content line`, `Other skip forms`, `Baseline reordered`, `Spec requirement removed` and `Secret file without added text`

## 2. Implementation

- [x] 2.1 Add the four leakage rules to `scripts/guards/diff-rules.mjs` (lockfiles skipped, the rule tests exempt, one report per rule and file)
- [x] 2.2 Add the scoped `AGENTS.md` and `CLAUDE.md` for the provenance and core folders, the coding standards and data sections in `AGENTS.md`, and make every `AGENTS.md` a protected path

- [x] 2.3 Harden after independent review: robust diff parsing (paths with spaces or quotes, header-like content, `--no-renames`), more skip forms, more leakage shapes, the baseline compared per key, a spec-requirement-removed rule instead of protecting whole specs, changed file names for secret files, more protected paths, closed string lists and warning codes in the API baseline

## 3. Verification

- [x] 3.1 Mutation-check the leakage rules (ten mutations, each caught)
- [x] 3.2 Scan this change's own diff with the rules (no findings)
- [x] 3.3 Run the root guard tests, `npm run check:copy` and `openspec validate add-leak-and-context-gates --strict`
