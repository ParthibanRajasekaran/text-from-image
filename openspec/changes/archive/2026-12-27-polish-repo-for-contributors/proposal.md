# Proposal

## Why

The repository at github.com/ParthibanRajasekaran/rendercheck is the first thing a contributor, an adopter or a reviewer opens, and today it reads like several projects stacked on each other. An audit of the tree found:

- `README.md` is 525 lines. The first 30 lines describe the SDK well. The rest describes the older browser OCR app (React and Vite badges, deploy steps, bundle analysis, a "Show your support" footer) and a Spec-Driven Development section addressed to "AI agents".
- `docs/` holds 25 loose files. Eight of them are one-off status reports (`IMPLEMENTATION_SUMMARY.md`, `STAFF_ENGINEER_IMPLEMENTATION.md`, `VERIFICATION_RESULTS.md`, `a11y-fix-summary.md`, `a11y-audit-findings.md`, `deprecation-report.md`, `FEATURE_FLAGS_ANALYSIS.md`, `roadmap-issues.md`), about 2,800 lines in total, none linked from the product and none maintained. They are the quickest tell that text was generated rather than written.
- There is no `ROADMAP.md` and no `GOVERNANCE.md`, so a visitor cannot tell where the project is heading, who decides, or how to become involved beyond sending a pull request.
- `CONTRIBUTING.md` points to files that are about to go (`IMPLEMENTATION_SUMMARY.md`, `a11y-audit-findings.md`) and has no short path to a first merged change.
- Repository settings: no topics, Discussions off, and GitHub reports the licence as "Other" although `LICENSE` is MIT text (the copyright line still names a retired product, "Extract Text From Image UK").
- Only two open issues carry `good first issue`, and none carry `help wanted`.

None of this is about product quality. The product is tested and documented where it matters (the package README, `STABILITY.md`, the OpenSpec specs, 1,448 package tests). The repository front door does not show that.

## What Changes

- **Remove stale status documents** from `docs/` after checking that no test, script, workflow or page references them. History keeps them. `docs/README.md` becomes a short index of what remains.
- **Rewrite the root `README.md`** to under 150 lines: one-line description, a real CLI output, install, a two-minute quickstart for the screenshot assertion and for provenance, a table of where things live in the repository, and links out. The browser OCR tool gets one short section and a pointer to `docs/ARCHITECTURE.md`. Deployment, bundle analysis and SDD detail move to the docs that already hold them or are dropped when they duplicate.
- **Add `ROADMAP.md`** with now, next, later and not planned, each item linked to an issue or an OpenSpec change, with no dates promised.
- **Add `GOVERNANCE.md`** that states how the project is run today (one maintainer), how decisions are made (OpenSpec change reviewed in a pull request), how a contributor becomes a reviewer or maintainer, and what the project will not do.
- **Contributor onboarding.** `CONTRIBUTING.md` gains "Your first pull request in 15 minutes" with commands that were run, and loses references to removed files. A list of nine hand-written starter issues, each verified against the current code before it is filed, is part of this change. Issues are created only after the maintainer approves the list.
- **Repository settings** (topics, Discussions, licence detection, private vulnerability reporting, labels) are written up as a checklist for the maintainer. They are not applied by this change.
- **Root layout audit.** `dist/`, `dataset/`, `api/`, `app/`, `specs/` and the other root folders are audited and the findings recorded in `design.md`. Nothing is moved in this change.
- **Copy rules stay.** No em dashes, no invented adoption, testimonials, logos or counts, no "first" or "only" claims, no AI wording. `npm run check:copy` passes.
- Out of scope: any change to the site, to `packages/rendercheck/src`, to the published package, to CI behaviour, replacing the security disclosure contact (recorded as an open question), moving root folders, and creating issues, labels, topics or settings without approval.

## Capabilities

### New Capabilities

- `repo-contributor-experience`: what the repository front door must contain and must not contain, how a first-time contributor is guided, and which checks keep it from drifting back.

### Modified Capabilities

None.

## Impact

- Deleted: the eight status documents above, plus any file the audit in `design.md` marks as safe to remove. Possibly `scripts/create-roadmap-issues.sh` (it reads `docs/roadmap-issues.md`; the issues it created already exist).
- Edited: `README.md`, `CONTRIBUTING.md`, `docs/README.md`, and any file that links to a removed document.
- New: `ROADMAP.md`, `GOVERNANCE.md`, a repository hygiene test in `src/test`, a traceability test for this change.
- No runtime, build or package change. The npm package `@rendercheck/sdk` is untouched, so no release is needed.
- Risk: removing a document that a test or script reads. Mitigation: a reference scan runs before every deletion, and the full test suite and `npm run check:copy` run after each group.
