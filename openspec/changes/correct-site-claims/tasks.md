# Tasks

## 1. Tests

- [x] 1.1 Add `src/test/siteContentAccuracy.spec.tsx` and its traceability test. Scenarios: all seven. Verify: each fails against the previous main (checked in a worktree).

## 2. Pages and examples

- [x] 2.1 Add `ToolGuide` and rewrite the four guide pages; remove the unused `JpgToWordGuide`. Scenarios: No export claims, Guides describe the real tool, Guides link to the tool, No missing dropzone. Verify: the four pass and the SEO tests still pass.
- [x] 2.2 Rewrite the contact page claims and its back links. Scenarios: Contact names the project, No response time promised. Verify: both pass.
- [x] 2.3 Fix the example workflow ref and the README wording. Scenario: Action ref is real. Verify: passes.

## 3. Close

- [x] 3.1 `openspec validate correct-site-claims --strict`, site tests, `npm run check:copy`, `npm run build`, then one pull request. Verify: all CI checks pass.
- [ ] 3.2 After merge, deploy (run the production deploy manually if it was skipped), confirm the live pages, and archive the change.
