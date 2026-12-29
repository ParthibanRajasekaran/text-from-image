# PO review: po5-action-packaging

Repo: /private/tmp/claude-501/-Users-anushkaparthiban/ec2fae37-f4fa-4dd1-88fa-f423297bb847/scratchpad/fix (main at 7a4481e), @rendercheck/sdk 0.9.1 (npm latest = 0.9.1, verified with `npm view`).
Method: read source/config, ran the shipped CLI (`dist/cli/index.js`), ran `annotate.mjs` on a temp record, `npm pack --dry-run`, `git ls-remote`, `gh issue list`. Not run: Playwright/Cypress example suites, a real GitHub workflow, a clean `npm install` of the tarball.

## 1. Features and acceptance criteria

Written criteria exist only for the contributor experience (openspec/specs/repo-contributor-experience/spec.md). There is no OpenSpec capability for the Action, packaging, install, release, or MCP registry listing. For those the criteria are implicit claims in packages/rendercheck/README.md, the Action's action.yml, STABILITY.md and workflows. That gap is itself finding G-01.

| # | Feature | Claim (source) | Verdict | Evidence |
|---|---|---|---|---|
| A1 | Action annotates PR with failing text and region | README "Pull request annotations": "annotations on the failing test line ... failing region x=140..." | Met | `node annotate.mjs` on a NOT_FOUND record printed `::error file=tests/a.spec.ts,line=12,title=RenderCheck%3A text not visible::Expected X, OCR read Y%0AFailing region on screen: x=1, y=2, 30×4 px`; absolute path relativised to GITHUB_WORKSPACE. Unit tests: __tests__/annotate.spec.ts. Not run on real GitHub. |
| A2 | Job summary table | action/annotate.mjs summaryMarkdown | Met | Code reviewed; empty case prints "No failing assertions." |
| A3 | Outlined screenshot artifact | action.yml upload step; README "a copy of the screenshot with the failing text outlined in red" | Partly met | Upload wiring exists (`actions/upload-artifact@v4`, retention 14 days). Outline drawing lives in src/core/failures.ts (outside this slice); the only end-to-end proof is the unreleased-ref example. Not exercised on a real runner. |
| A4 | Inputs `report-dir`, `upload`, `artifact-name`; output `failures` | action.yml | Partly met | Defined and wired. Not documented in README (README shows only bare `uses:`). `RENDERCHECK_MAX_ANNOTATIONS` env is read in annotate.mjs but not an input and not documented. |
| A5 | "on GitHub Actions this is already the default" | README + action.yml | Met | src/core/failures.ts:38-40 (`GITHUB_ACTIONS === 'true'` -> `rendercheck-report`). Note line 38 treats `''` as falsy so the "explicitly off" branch on line 39 is reached; behaviour correct. |
| A6 | Consumer can adopt the Action | README: `uses: .../action@<ref>`; examples/github-actions.yml | Not met | Example pins `@foundation/phase-1`. `git ls-remote` shows branches main and domain-migration plus feature branches, no `foundation/phase-1`, and no action tag (tags are only `rendercheck-v*`). README gives `<ref>` with no value to use. A user copying the example gets "unable to resolve action". |
| P1 | package.json exports/bin/files | package.json | Met | All 13 export targets present in `npm pack --dry-run` (61 files, 1.16 MB packed). `bin.rendercheck` -> dist/cli/index.js with shebang; `files` excludes cli/index.mjs. Release workflow checks 15 entries but not dist/cli/index.js. |
| P2 | engines node >=18 | package.json; README "Requires Node 18+" | Unverifiable | CI runs SDK tests only on Node 24 (quality.yml:132); site matrix is 22.x; release builds on 24. Node 18 and 20 never executed. Node 18 is past upstream EOL. |
| P3 | peerDependencies @playwright/test >=1.40, cypress >=12 (optional) | package.json, README | Partly met | Optional peers set correctly. Only Playwright 1.64.1 (devDependency pin) and Cypress 13 / 16.7.0 are tested. 1.40..1.63 and Cypress 12 untested; README discloses Cypress limits but not Playwright's. |
| P4 | Examples folder | README "Example" | Partly met | examples/{playwright,cypress,github-actions.yml} exist and run in CI. They import `../../src/playwright` and `../../dist/cypress/plugin`, not `@rendercheck/sdk/...`, so the published exports map and the packed tarball are never exercised. Examples are not in the tarball (`files`), but the npm README links `examples/github-actions.yml`, `./action` and tells users to `npm run test:example`, which only works in a git clone. |
| I1 | Install and first run | README Install: `npm install --save-dev @rendercheck/sdk` | Partly met | CLI path works: `verify` on a demo PNG -> `PASS "Total" is visible (confidence 93%)`, exit 0, 0.35 s; wrong text -> FAIL exit 1; missing file -> `rendercheck: Image not found: nofile.png`, exit 2 (matches "0 pass, 1 failed, 2 error"). Playwright path: the only mention of `npx playwright install chromium` is under "Example" (README line ~498), not in Install or the Playwright section. Language data: README says English ships in the package (true, @tesseract.js-data/eng dependency); non-English steps are in the Playwright section only and say "download the .traineddata file" with no URL or file-name format beyond `<lang>.traineddata.gz` in the options table (extension mismatch: prose says `.traineddata`, table says `.traineddata.gz`). |
| R1 | Release process | release-rendercheck.yml header; GOVERNANCE.md | Partly met | Tag-triggered OIDC trusted publishing with provenance, tag-vs-package.json check, build, tests, tarball content check. Gaps below (G-05, G-06). Header comment example `rendercheck-v0.2.1` is stale. |
| R2 | MCP Registry listing | server.json, publish-mcp-registry.yml | Partly met | server.json name/version/identifier match package.json `mcpName`/version; workflow verifies this at publish time and is manual (`workflow_dispatch`), main-only, pinned publisher with sha256. No CI check that server.json version equals package.json version before a release; drift is detected only when someone runs the manual job. |
| D1 | Root README (spec: <=150 lines, install command + output block in first 30 lines, links resolve, no stale sections) | repo-contributor-experience spec | Met | 93 lines; install block at line ~17 and output fence at line ~11; all `./` links resolve (scripted); no em dashes (`grep -c` = 0 in README, ROADMAP, GOVERNANCE, CONTRIBUTING, package README, SECURITY). |
| D2 | docs/ index complete | spec "Docs index complete" | Met for top level | Every top-level docs/*.md is named in docs/README.md. Subfolder contents named by folder only. |
| D3 | CLI.md / MCP.md | issue #208, #209 | Not met | No CLI.md or MCP.md anywhere (grep). No document references them. The CLI and MCP are documented only in package README sections and on the site; open issues #208 and #209 track the gap. `rendercheck --help` is the only full flag reference and omits `init --agents` valid values detail beyond the list. |
| C1 | CONTRIBUTING first-PR path (spec) | spec | Met | Section first in file; commands exist (`check:copy`, test files exist, npm scripts dev/lint/preview/analyze/test:a11y exist). Whether `npm install` in packages/rendercheck succeeds without `--legacy-peer-deps` is Unverifiable (CI uses the flag in both quality.yml and release). |
| C2 | ROADMAP (Now/Next/Later/Not planned, linked, no dates/demand claims, provenance boundaries) | spec | Met | Sections present; items link to issues #116, #189, #113, #204-#212 etc.; no dates; Not planned lists ML classifier, screenshots, network service. All linked issues are open (`gh issue list`). Note Later items "hosted history" and "SSO" sit beside the "no network service" boundary; the boundary is scoped to provenance, acceptable. |
| C3 | GOVERNANCE (sections; real people only) | spec | Met | Maintainers, Decisions, Becoming a maintainer, Conflicts, Scope. |
| C4 | Issue templates | .github/ISSUE_TEMPLATE | Partly met | bug_report, feature_request, config.yml (blank issues off, security link). Bug-report "Area" options are `SDK (Playwright), SDK (Cypress), Site or tool, Docs`: no CLI, MCP, provenance or Action option, though those are the majority of 0.7-0.9 surface. Version field says "output of npm ls", not `rendercheck --version`. |
| C5 | No unbacked adoption claims / front-door copy | spec | Met | See D1. |

Counts (rows above, 22 criteria incl. sub-rows): Met 10, Partly met 9, Not met 2 (A6, D3), Unverifiable 1 (P2; C1's npm-install note is a caveat inside Met).

## 2. Consistency across surfaces

- Repo identity: package.json, server.json, workflows and root README all use ParthibanRajasekaran/rendercheck. The package README line 418 and the test that guards it still point to `ParthibanRajasekaran/text-from-image` (G-03).
- Exit codes: README (0/1/2), `--help`, STABILITY.md agree; STABILITY covers only provenance and says so; `verify`/`read` exit codes are not under any stability promise yet README presents them as fixed.
- Naming: flag is `--min-contrast` / `--min-confidence` on CLI vs `minContrastRatio` / `minConfidence` in the library. README documents both separately; the CLI `--help` and library options table never cross-reference.
- Action vs library env: Action input `report-dir` maps to `RENDERCHECK_REPORT_DIR`; in README's YAML the env is shown but the input is not, so a user who sets the env in the test step but not the input to the Action step (different working dir) silently gets "No failing assertions." (annotate.mjs prints that when the directory is missing). Misconfiguration is indistinguishable from success.
- Action pins: action.yml uses `actions/upload-artifact@v4` by tag; the MCP publish workflow pins checkout by SHA, quality.yml uses `@v7`. Mixed pinning policy; the example workflow uses checkout/setup-node `@v4`.
- Node: README "Node 18+", CONTRIBUTING "SDK supports Node 18 or later", CI tests 24 only.
- Docs split: CLI and MCP reference exists in three places (package README, `--help`, site /developers), none authoritative; no CLI.md/MCP.md.
- npm README vs repository: relative links (`./action`, `examples/github-actions.yml`, `CHANGELOG.md` is shipped, `SECURITY.md` uses absolute URL) break on npmjs.com for the first two.

## 3. Gaps

### G-01 (high) Action and packaging have no written acceptance criteria
- Missing: no openspec capability for github-action, packaging/exports, install/first-run, release, MCP registry. Evidence: `ls openspec/specs` has 11 capabilities, none of these.
- Impact: nothing stops regressions such as G-02 or G-05; STABILITY.md also excludes the Action's inputs/outputs.
- Fix: add openspec/specs/github-action/spec.md and release-packaging/spec.md. Scenarios: input defaults; annotation format; 10-annotation cap with notice; `failures` output; example workflow refs resolve; tarball contains every export target and the bin; server.json equals package.json. Acceptance: tests in __tests__ assert each scenario.

### G-02 (blocker for Action adoption) Documented Action reference does not exist
- Evidence: examples/github-actions.yml last step `uses: ParthibanRajasekaran/rendercheck/packages/rendercheck/action@foundation/phase-1`; `git ls-remote` has no such ref and no action tag; README says `@<ref>` without a value; root README tells callers to change `uses:` to `@<ref>`.
- Impact: copy-paste fails at job setup; CHANGELOG 0.9.0 told consumers to "update action references" to a path that has no release.
- Fix: create an immutable tag (for example `action-v1`, plus moving `action-v1` policy) or document `@main`/a SHA; update examples/github-actions.yml, packages/rendercheck/README.md, README.md; add a test that greps every `uses: ParthibanRajasekaran/rendercheck/...@ref` in docs and verifies the ref format is a tag/SHA, and a release step that creates the tag. Also fix the example's `packages/rendercheck/...` paths, which only make sense inside this repo, by adding a consumer-style example.

### G-03 (medium) Package README links to the old repository, and a test enforces it
- Evidence: packages/rendercheck/README.md:418 -> `.../text-from-image/blob/main/.../STABILITY.md`; __tests__/provenance/stability-policy.spec.ts:47 asserts exactly that URL. CHANGELOG 0.9.0 claims links were moved.
- Impact: link depends on a GitHub redirect and ships on npm; the test cements the stale name.
- Fix: change link to `ParthibanRajasekaran/rendercheck` and update the regex in stability-policy.spec.ts line 47. Acceptance: `grep -rn text-from-image packages/rendercheck/README.md packages/rendercheck/STABILITY.md` returns nothing; test passes.

### G-04 (high) First-run path for Playwright users is incomplete
- Evidence: Install section (README lines 22-27) has no browser step; `npx playwright install chromium` appears only under "Example" (the repo's own example suite). No mention of `--with-deps` on CI Linux, which the repo's own CI uses. Language-data note says `.traineddata` in prose and `<lang>.traineddata.gz` in the options table.
- Impact: new user running the quickstart in a project without browsers gets a Playwright error, not a RenderCheck message; non-English users cannot tell which file to download.
- Fix: add "Before your first test" under Install: Playwright projects need `npx playwright install` (CI: `--with-deps`); Cypress needs nothing extra; CLI needs nothing. State the exact language-file name and source. Acceptance: README contains the command in Install; new test in a docs spec checks it.

### G-05 (high) Release gating gaps
- Evidence: release-rendercheck.yml verifies tag==package.json but not server.json, CHANGELOG entry for the version, docs/release-notes/rendercheck-vX.md, or dist/cli/index.js in the tarball; no tarball install smoke test (`npm i ./pack.tgz` then `npx rendercheck --version`, `require('@rendercheck/sdk/provenance')`, ESM import of each export). Examples import `../../src`, so the exports map is never executed. MCP registry publish is manual and separate; nothing links it to the release.
- Impact: a release can ship with a broken bin/export or stale server.json that only fails at the manual registry step.
- Fix: in release-rendercheck.yml add steps: compare server.json version and `packages[0].version`; `grep` CHANGELOG for `## [version]`; add `dist/cli/index.js` and schemas to the file list; install the tgz into a temp dir and run a CJS require, an ESM import for all 6 subpaths, `rendercheck --version` and `verify` on a bundled PNG. Optionally trigger publish-mcp-registry after publish. Acceptance: a deliberately mismatched server.json makes the workflow fail.

### G-06 (medium) Support matrix is wider than what is tested
- Evidence: engines >=18, Playwright >=1.40, Cypress >=12; CI SDK job is Node 24 only (quality.yml:132), Playwright 1.64.1 only.
- Impact: README and package.json promise ranges nobody verifies; a Node 18 or Playwright 1.40 user is the first tester.
- Fix: matrix Node 18/20/22/24 for `npm test` (offline job stays on Linux), and a job with `@playwright/test@1.40` and `@latest` for the example; or narrow engines/peer ranges to what is tested. Acceptance: matrix visible in quality.yml.

### G-07 (medium) Action docs and failure-visibility
- Evidence: README shows no inputs table; `RENDERCHECK_MAX_ANNOTATIONS`, `failures` output and the Action never failing the job are undocumented; missing report dir and empty report dir both print "No failing assertions."; action.yml inputs `upload` uses string compare.
- Impact: misconfigured `report-dir` looks like a green run (see section 2).
- Fix: add inputs/outputs table to packages/rendercheck/README.md; in annotate.mjs distinguish "directory not found" with a `::warning::`; document `fail-on-findings` decision or add an input. Acceptance: annotate.spec.ts test for missing dir emits the warning.

### G-08 (medium) No CLI.md / MCP.md reference
- Evidence: no files; issues #208, #209 open; package README mixes four concerns in 400+ lines (CLI, MCP, provenance, diff).
- Impact: agents and users cannot find flags/tool schemas in one place; `init` agent options and `stats` are documented in one line each.
- Fix: add packages/rendercheck/docs/CLI.md and MCP.md (generated or tested from `--help` and mcp-schemas.snapshot.json); list in `files` or link by absolute URL; test that every flag in `--help` appears in CLI.md and every tool in the snapshot appears in MCP.md.

### G-09 (low) npm-page broken links
- Evidence: package README links `./action`, `examples/github-actions.yml`, `npm run test:example`, none shipped in tarball.
- Fix: use absolute GitHub URLs, or add a test that every relative link in packages/rendercheck/README.md resolves inside `npm pack` files.

### G-10 (low) Issue template coverage
- Evidence: bug_report.yml area list lacks CLI, MCP server, provenance, GitHub Action; version prompt uses `npm ls` only.
- Fix: extend options; ask for `rendercheck --version`; add a config.yml contact link to Discussions or docs if enabled.

### G-11 (low) Stale text in workflow header and CONTRIBUTING
- Evidence: release-rendercheck.yml line 7 example tag `rendercheck-v0.2.1`; CONTRIBUTING.md is 600 lines and most of it (lines 49-600: dev server, a11y, deprecation, bundle analysis) is about the site; no SDK-release section, no mention of OpenSpec archive step at release.
- Fix: update header; add "Releasing the SDK" section (bump package.json + server.json + CHANGELOG + docs/release-notes, tag, run registry workflow).

## 4. Fine but undocumented
- `rendercheck init --dry-run` lists 7 files (CLAUDE.md, .mcp.json, AGENTS.md, .cursor/*, .github/copilot-instructions.md, .vscode/mcp.json); file list not in README.
- Annotation cap of 10 with a `::notice::` for the remainder (annotate.mjs).
- `--help` prints docs URL https://getrendercheck.com/rendercheck.
- MCP Registry publish is idempotent (skips if version already listed).
- Release publishes with `--provenance`.
- Usage log opt-out is documented (fine); `rendercheck stats` has no flag documentation.

## 5. Documented but not true (or not verifiable)
- examples/github-actions.yml action ref `@foundation/phase-1` does not exist (G-02).
- Package README "Example ... `npm run test:example`" and "[`action/`](./action)" read as available to installers; they are not in the package.
- "Requires Node 18+" is untested.
- CHANGELOG 0.9.0: "SDK repository and issue links now point to the canonical repository" is false for README:418.
- README root: "The MCP server is also listed on Serverdex" is a third-party listing I did not verify.
