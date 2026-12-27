# Design

## Decisions

1. **Front door first, structure later.** This change touches Markdown files, one script and tests. It moves no source folder, so it cannot break the build or the published package.
2. **Delete, do not archive.** Git history keeps every removed file. An `archive/` folder in the tree would keep the same noise in view. The only exception is a document that records a decision; those become an ADR under `docs/adr/` if the maintainer wants to keep them.
3. **Check references before every deletion.** A scan for the file name across tracked files, scripts, workflows and tests must come back empty (apart from the files being removed together), or the referencing line is fixed in the same commit.
4. **README structure (target 120 to 140 lines).** Title and one-sentence description; real CLI output for the screenshot assertion; install; quickstart for Playwright; quickstart for provenance (read, then diff) with real output copied from a run, not typed; "What is in this repository" table (`packages/rendercheck`, the site at the root, `openspec/`, `skills/`, `docs/`); a short section on the browser OCR tool; project status in one honest sentence (developer beta, versions tested); links to docs, security, contributing, governance, roadmap, licence. Badges: licence and npm version only, both backed by live endpoints.
5. **ROADMAP.md source of truth.** Items come from open issues and OpenSpec changes, nothing else. Now: active changes in `openspec/changes/`. Next: issues labelled `enhancement` that have a written scope. Later: ideas labelled `idea` and `needs-demand`, stated as "only if asked for". Not planned: the boundaries already fixed in the provenance specs. No dates.
6. **GOVERNANCE.md is honest about size.** One maintainer today. It says so, and says what that means (response times are best effort, as in `SECURITY.md`). The path to reviewer and maintainer is concrete: merged contributions, a review history, and an invitation by the existing maintainer. It records that behaviour changes go through an OpenSpec change and a pull request.
7. **CONTRIBUTING.md first path.** Clone, `npm install`, run one package test file, make a change, run `npm test` and `npm run check:copy`, open a pull request with the template. Stale links are fixed. The existing standards sections stay below the new section.
8. **Hygiene test.** One test file in `src/test` reads the front door files and asserts the scenarios in the spec (line count, links resolve, section names, removed names absent, no em dashes). It is a normal test, so CI keeps the front door from drifting.
9. **Applying settings is the maintainer's call.** The checklist below is written for them to apply in the GitHub settings page or with `gh`; this change does not run those commands.

## Audit of `docs/`

Reference scan result: file name found in tracked text, excluding the file itself.

| File | Lines | Referenced by | Decision |
| --- | --- | --- | --- |
| `IMPLEMENTATION_SUMMARY.md` | 458 | `CONTRIBUTING.md` | Delete, fix link |
| `STAFF_ENGINEER_IMPLEMENTATION.md` | 421 | none | Delete |
| `VERIFICATION_RESULTS.md` | 324 | none | Delete |
| `a11y-fix-summary.md` | 686 | `VERIFICATION_RESULTS.md` (also deleted) | Delete |
| `a11y-audit-findings.md` | 389 | `CONTRIBUTING.md`, `VERIFICATION_RESULTS.md` | Delete, fix link |
| `deprecation-report.md` | 190 | none | Delete |
| `FEATURE_FLAGS_ANALYSIS.md` | 247 | `IMPLEMENTATION_SUMMARY.md`, `NO_DRIFT.md` | Delete, fix link in `NO_DRIFT.md` |
| `roadmap-issues.md` | 73 | `scripts/create-roadmap-issues.sh` | Delete with the script after confirming the issues it drafts already exist (open issues #113 to #117 look like them) and that no `package.json` script or workflow calls it |
| `tests.md` | 50 | none | Delete (restates `npm run test`) |
| `ARCHITECTURE.md` | 97 | `src/test/architectureDoc.spec.ts`, README | Keep |
| `adr/0001-adopt-sdd.md` | | | Keep |
| `DEPLOYMENT.md`, `NO_DRIFT.md`, `GUARDRAILS.md`, `ERROR_HANDLING_GUIDE.md` | 387, 537, 655, 509 | each other, `scripts/validate-env.mjs`, README | Keep for now; review for tone and length in a later change; list in the docs index under "Operations" |
| `MIGRATION.md`, `DEPRECATED.md` | 391, 215 | `CONTRIBUTING.md`, app components, `scripts/check-legacy-shims.mjs` | Keep |
| `release-notes/*` | | | Keep |
| `evidence/*` | | `scripts/evidence-snapshot.mjs`, `src/test/evidenceSnapshot.spec.ts` | Keep the snapshot tooling; see open question 2 |
| `build/enterprise-saas-preflight-audit.md` | | `scripts/claims-audit.mjs` (path exclusion only) | Delete if the exclusion is not needed for a file that remains; otherwise keep and note |
| `design/*`, `articles/SUBMISSION-GUIDE.md` | | none | Maintainer decision (open question 3); default: delete the design reviews, keep nothing for article submission |
| `outreach/DOCTOR4AFRICA-SCRIPT.md` | | none | Delete from the public repository; see open question 1 |

## Audit of root folders (findings only, nothing moved)

| Folder | Tracked files | Finding |
| --- | --- | --- |
| `dist/` | 0 | Build output, ignored. Fine. |
| `api/`, `app/` | 0 | Contain only `node_modules`, not tracked, not in `.gitignore`. Local leftovers; add to `.gitignore` or delete locally. |
| `dataset/` | 2 | An example set for UI verification. Keep; mention in the README table. |
| `specs/` | 10 | The Spec-Driven Development inputs used by `npm run spec:*` and CI job `spec`. Keep; the README table explains the difference between `specs/` (product contracts) and `openspec/` (change process). |
| `skills/` | 4 | The published agent skill. Keep. |
| `src/`, `services/`, `lib/`, `hooks/`, `types/`, `components/`, `pages/`, `utils/` | | The site and browser tool at the repository root. Moving them under an `apps/site` folder is the real tidy-up. It touches every import, `vercel.json`, CI and the deploy; it is proposed as a separate later change, not done here. |

## Starter issues (to be filed only after approval)

Each is checked against the current main branch before filing. If one cannot be reproduced or the files have changed, it is replaced, not filed.

1. **`provenance diff` with no arguments treats `diff` as a file name.** Files: `packages/rendercheck/src/cli`. Checked on acfc42e: it exits 2 but prints `cannot read file: ENOENT`, which hides the real mistake. Acceptance: running `rendercheck provenance diff` prints a usage line naming both file arguments and exits 2; a test covers it. Size: small.
2. **Add the missing accessible name to the small unlabelled control on `/rendercheck` at 375 px.** Files: `pages/` for the route, found with the measurement script (`npm run measure:site`). Acceptance: the script reports no unlabelled control; a test asserts the name. Size: small.
3. **Clear the four remaining ESLint errors in the site code** (reproduced on acfc42e) Files: `components/layouts/ContentLayout.tsx`, `components/shell/Header.tsx`, `components/ui/CodeBlock.tsx`. (`ContentLayout` unused props, `Header` state set in an effect, `CodeBlock` tab index). Acceptance: `npx eslint` on those files exits 0. Size: small.
4. **Fix the root TypeScript errors that come from test files** Checked on acfc42e: 77 errors under the root config, in `e2e/*.spec.ts`, `playwright.config.ts`, `src/test/evidenceSnapshot.spec.ts`, `components/shell/Header.tsx` and package test and CLI files. Files: `tsconfig.json` and the e2e specs (pick one folder per pull request). (`src/test/evidenceSnapshot.spec.ts` and the package test files included by the root config). Acceptance: `npx tsc --noEmit` exits 0 or the exclusion is justified in the config. Size: medium.
5. **Write `packages/rendercheck/CLI.md`** Files: `packages/rendercheck/CLI.md` (new), `packages/rendercheck/README.md`., a reference of the CLI commands and flags generated from `--help`, linked from the package README. Acceptance: a test fails when a flag in `--help` is missing from the file. Size: medium.
6. **Write `packages/rendercheck/MCP.md`** Files: `packages/rendercheck/MCP.md` (new), `packages/rendercheck/README.md`., a reference of the MCP tools, their input fields and the example output. Acceptance: a test compares tool names and input fields with the server. Size: medium.
7. **Add a GitHub Actions example that gates a pull request on `provenance --fail-on`** Files: `packages/rendercheck/examples/provenance-gate.yml` (new), `packages/rendercheck/README.md`., under `packages/rendercheck/examples`. Acceptance: the workflow file passes `actionlint` and the README links it. Size: small.
8. **Add a provenance fixture for one more PNG generator format** Files: `packages/rendercheck/__tests__/provenance/fixtures` and the fixture corpus test. that stores its settings in text chunks, using an image the contributor generated and licensed CC0. Acceptance: the fixture corpus test passes and the outcome is `ai_claim_in_metadata`. Size: medium.
9. **Add one OCR language to the bundled set and report the size cost.** Narrows existing issue #113 (more OCR languages) to a single language. Files: the OCR language configuration under `packages/rendercheck/src/core`. Acceptance: the language is recognised in a test image and the added bytes are stated in the pull request. Size: medium.

Existing issues #189 (screenshot text overflow edge case) and #113 stay open as starters in their own right; the nine above are additional.

Labels: starter issues get `good first issue` (small) or `help wanted` (medium). Both labels already exist; no new label is needed. `help wanted` has no open issue today.

## Repository settings checklist (maintainer applies)

- [ ] Topics: `ocr`, `playwright`, `cypress`, `testing`, `screenshot-testing`, `visual-testing`, `mcp`, `model-context-protocol`, `content-credentials`, `c2pa`, `image-provenance`, `typescript`, `privacy`, `offline`.
- [ ] Discussions: enable, with categories Q&A, Ideas and Show and tell. Pin a short welcome post that links to `CONTRIBUTING.md`.
- [ ] Private vulnerability reporting: enable (issue #116 already tracks it).
- [ ] Licence detection: GitHub reports "Other". Likely cause: the copyright line names a retired product. Decide the copyright holder line, then check the licence panel reads MIT.
- [ ] About box: keep the current description; add the website.
- [ ] Labels: add a short description to `good first issue` and `help wanted` so GitHub shows what they mean.
- [ ] Branch protection: keep review required; note in `GOVERNANCE.md` how a solo maintainer handles it.
- [ ] Social preview image: upload a 1280 by 640 image made from the site hero.

## Open questions for the maintainer

1. **`docs/outreach/DOCTOR4AFRICA-SCRIPT.md`** names an outside organisation and labels it as visa evidence in a public repository. The site already hides its case-studies page for the same reason. Recommendation: remove it from the public repo (it stays in history; if history must be cleaned, that is a separate, destructive step that needs its own approval).
2. **`docs/evidence/*`** includes `tech-nation-reviewer-journey.md` and a tracking dashboard. Useful evidence structure, but a public repo is a strange place for a visa-journey note. Options: keep as is, or move the private parts to a private repository and keep only the snapshot tooling here.
3. **`docs/design/*` and `docs/articles/SUBMISSION-GUIDE.md`**: internal working notes. Default: delete.
4. **Disclosure contact.** `SECURITY.md` and the site point to a personal Gmail address. Replacing it with a project address is out of scope here and noted as a follow-up.
5. **Copyright line** in `LICENSE`: what name should appear?

## Risks

- A document is removed that someone depends on. Mitigation: reference scan per file, history keeps content, and the hygiene test lists removed names.
- The README loses material that deserved to stay. Mitigation: deployment and architecture content already exists in `docs/DEPLOYMENT.md` and `docs/ARCHITECTURE.md`; the task compares the old README sections with those files and moves anything unique before deleting it.
- Starter issues age badly. Mitigation: each is reproduced right before it is filed, and the change records the commit it was checked against.
