# Tasks

Paths are under the repository root. In every group, write the failing test for each named scenario before the change that satisfies it. Test titles are `"repo-contributor-experience: <Scenario name>"`. After each group `npm test` and `npm run check:copy` must pass, and the group is committed on its own (conventional, lowercase, atomic, no em dashes). Nothing in this change edits `packages/rendercheck/src` or CI workflows.

## 1. Traceability and the hygiene test

- [x] 1.1 Add `src/test/repoFrontDoor.spec.ts` and a strict traceability test for this change using the existing helper. The hygiene test reads `README.md`, `CONTRIBUTING.md`, `ROADMAP.md`, `GOVERNANCE.md` and `docs/README.md`. Scenarios: all 22 in the spec. Verify: each fails now for the right reason (missing file or line count), and a planted em dash in a front door file fails the copy scenarios.

## 2. Remove stale documents

- [x] 2.1 Re-run the reference scan for every file in the audit table of `design.md` and record any new reference. Verify: the scan output is pasted in the pull request.
- [x] 2.2 Delete `IMPLEMENTATION_SUMMARY.md`, `STAFF_ENGINEER_IMPLEMENTATION.md`, `VERIFICATION_RESULTS.md`, `a11y-fix-summary.md`, `a11y-audit-findings.md`, `deprecation-report.md`, `FEATURE_FLAGS_ANALYSIS.md`, `tests.md` and `roadmap-issues.md` from `docs/`; delete `scripts/create-roadmap-issues.sh` after confirming nothing calls it; fix the links in `CONTRIBUTING.md` and `docs/NO_DRIFT.md`. Scenarios: Status reports removed, No links to removed documents. Verify: the two scenarios pass; `npm test` passes.
- [x] 2.3 Apply the maintainer's answers to open questions 1 to 3 (outreach script, evidence journey note, design and article notes). Remove only what was approved. Verify: `scripts/claims-audit.mjs` still passes if `docs/build` is touched.
- [x] 2.4 Rewrite `docs/README.md` as a short index grouped Architecture, Operations, Migration, Releases, Evidence. Scenario: Docs index complete. Verify: the scenario passes.

## 3. README

- [x] 3.1 Compare each section of the current README with `docs/ARCHITECTURE.md` and `docs/DEPLOYMENT.md`; move anything unique there, then drop the rest. Verify: a short list of moved and dropped sections is in the pull request.
- [x] 3.2 Run the tool and copy real output into the README: one screenshot assertion failure message, one `rendercheck provenance` report, one `provenance diff` headline. Verify: each pasted block matches a fresh run of the command at the commit.
- [x] 3.3 Write the new `README.md` (target 120 to 140 lines). Scenarios: README length, README first screen, README links resolve, README leaves out stale sections. Verify: the four scenarios pass.

## 4. Roadmap, governance, contributing

- [x] 4.1 Write `ROADMAP.md` from open issues and `openspec/changes/`. Scenarios: Roadmap sections, Roadmap items are linked, Roadmap has no dates or demand claims, Roadmap keeps the provenance boundaries. Verify: the scenarios pass.
- [x] 4.2 Write `GOVERNANCE.md`. Scenarios: Governance sections, Governance names real people only. Verify: the scenarios pass.
- [x] 4.3 Add "Your first pull request in 15 minutes" to the top of `CONTRIBUTING.md` and fix its links. Scenarios: First pull request section, Contributing commands exist, Contributing links resolve. Verify: a person who has not seen the repo can follow it; run every command from a fresh clone in a temporary directory and record the elapsed time.
- [x] 4.4 Run `npm run check:copy` and the scans for em dashes and unbacked adoption claims. Scenarios: No em dashes in front door files, No unbacked adoption claims, Copy check passes. Verify: all pass.

## 5. Starter issues and settings (needs approval)

- [ ] 5.1 For each of the nine entries in `design.md`, reproduce the problem on current main and record the commit checked. Replace any that no longer reproduce. Scenarios: Starter issue count and fields. Verify: the list in `design.md` is updated with the commit hash.
- [ ] 5.2 Present the list and the settings checklist to the maintainer. Do not file anything yet. Scenarios: Starter issues filed only after approval, Settings checklist present. Verify: the maintainer's approval is in the conversation.
- [ ] 5.3 After approval only: file the approved issues with `gh issue create` using the labels in `design.md`, and link them from `ROADMAP.md` and `CONTRIBUTING.md`. Verify: `gh issue list --label "good first issue"` shows them.

## 6. Review and close

- [x] 6.1 Independent read-only review: open the repository as a first-time visitor, follow the first pull request path, and list anything that reads as generated, stale or unbacked. Verify: findings are fixed or listed with a reason.
- [x] 6.2 Run `openspec validate polish-repo-for-contributors --strict`, `npm test`, `npm run check:copy`, then open one pull request. Verify: all CI checks pass.
- [ ] 6.3 After merge: archive the change with `openspec archive polish-repo-for-contributors --yes` in its own small pull request. Verify: the main spec `repo-contributor-experience` exists.
