# PO review, slice po4-diff-schemas: provenance comparison, JSON Schemas, STABILITY, library export

Repo: scratchpad/fix (main, @rendercheck/sdk 0.9.1). Read-only. Evidence: source, tests, the built CLI (`packages/rendercheck/dist/cli/index.js`) on temp PNGs in `scratchpad/review/po/w/`, live fetch of one schema from getrendercheck.com.

Test run (read-only): `npx vitest run` on schemas-*, compare-*, cli-diff*, folder, mcp-compare, cli-diff: 23 files, 257 tests, all pass. Every one of the 36 `#### Scenario:` headings in `openspec/specs/provenance-comparison/spec.md` appears as a test title (grep), and `traceability-diff.spec.ts` / `traceability-schemas.spec.ts` enforce this in CI.

## 1. Features and acceptance criteria, with verdicts

Verdicts are per requirement (a requirement is Met when all its scenarios have a passing test and, where cheap, I reproduced it with the CLI).

### 1a. provenance-comparison (openspec/specs/provenance-comparison/spec.md), 13 requirements
| Requirement | Verdict | Evidence |
|---|---|---|
| Comparison report (fields, notice/prohibited text equal to provenance report) | Met | `src/provenance/compare.ts:34-48,203-216`; `compare-report.spec.ts`; CLI JSON printed all fields |
| Four headlines | Met | `headlineOf` compare.ts:187; CLI: same metadata different pixels -> survived; stripped -> lost; plain-text -> lost; no claim original -> nothing_to_preserve with `added` signal |
| Nothing to preserve is not a finding | Met | SUMMARIES compare.ts:60-65 says "says nothing about how either image was made" |
| Signal matching, three passes | Met | `matchSignals` compare.ts:140-175, linear time; `compare-signals.spec.ts` |
| Signal order | Met | same function; test "Added entries last" |
| Signal entries (`original`/`processed`/`differs`) | Met | compare.ts:155-171; schema `signal_change` |
| Unusable input names the side | Met | CLI: `unusable input: original: empty file`, `processed: unsupported format...`; both bad -> original (exit 2) |
| Reading warnings carried over | Met | `warningsOf` compare.ts:52-59 |
| Fixed summaries, no metadata text | Met | `sideOf` copies closed-set fields only; `clean()` rejects values outside closed sets |
| Banned wording | Met | `compare-wording.spec.ts`; I read the text output for `lost`: no banned word |
| Metadata only | Met | no pixel code in compare path; CLI survived on different pixels |
| Same limits as the reader | Met | `compare-limits.spec.ts`, `reportForTooLarge` path in `src/cli/diff.ts:28-31` |
| Offline | Met | `provenance-offline.spec.ts`, `helpers/network.ts`, import guard `helpers/imports.ts` |

### 1b. provenance-cli diff requirements (spec lines 163-385)
Diff command (file/folder/mixed), text and JSON output, exit codes, gates, folder pairing, folder report and fields, pair warnings, unreadable file, usage record, folder exit codes and gates, folder limits, path sanitising, help text: all Met. CLI reproduced: exit 1 on `--fail-on lost` (stripped), exit 0 on same, `--fail-on changed` fires on lost, `--fail-on ai-claim` on diff -> exit 2 "Accepted values: lost, changed", `--fail-on lost` on single -> exit 2 "The only accepted value is: ai-claim", file vs directory -> exit 2 "Nothing was read", `diff` with 0/1 words -> usage + exit 2, folder with lost + survived + unusable + unmatched -> counts correct, `--fail-on lost` exit 1, unusable named on stderr. Not run by me: no-read-permission file, symlinks, 10,000/32 limits (covered by `folder.spec.ts`, `cli-diff-folder.spec.ts`).

### 1c. provenance-mcp compare_provenance (spec lines 142-227)
Tool registered, no directories, description states metadata-only / no signature validation / nothing_to_preserve is not "human-made" and embeds NOTICE and PROHIBITED_USES (`src/mcp/compare.ts:9-20`), usage record without paths, earlier tools unchanged (`mcp-schemas.snapshot.json`). Met. Returns `structuredContent` plus text JSON (`server.ts:131`); validated against the schema in `schemas-surfaces.spec.ts`.

### 1d. provenance-report-schemas (openspec/specs/provenance-report-schemas/spec.md), 8 requirements
| Requirement | Verdict | Evidence |
|---|---|---|
| Schemas published with package | Met | package.json `files` + `exports` (lines 56-60 region); `schemas-package.spec.ts` runs `npm pack` and requires/imports each file from a clean install |
| Real output validates (library, CLI, MCP, every outcome/headline, folder) | Met | `schemas-surfaces.spec.ts` (9 cases through a child process and in-memory MCP client); I also validated my own folder JSON with ajv strict: valid |
| Honest invariants | Met | `schemas-contract.spec.ts` (conclusive const false, closed enums, no score-like names) |
| Schema and code cannot drift | Met | emitted-key walk, required-key check, enums read from TS union types (`unionMembers`) |
| Additive changes | Met | "Unknown field passes" over every sample |
| Versions kept | Met, weak | test only checks file name set is 1..N with no gap and N = emitted version |
| Stability policy | Partly met | ships and is linked, but link points at the old repo name (G7); several promises unbacked (G4) |
| Site copy equals package copy | Met | `schemas-site.spec.ts` byte-equal; live `curl https://getrendercheck.com/schemas/provenance-comparison.v1.schema.json` is byte-equal to the package file, HTTP 200, `access-control-allow-origin: *` |

### 1e. STABILITY.md promises versus what is enforced
| Promise | Enforced by | Verdict |
|---|---|---|
| JSON field names/enums of three shapes | schema tests above | Enforced |
| CLI flags `--json --quiet --fail-on` and values | `stability-policy.spec.ts` reads `--help` | Enforced |
| MCP tool names and input fields | same spec plus snapshot | Enforced |
| Library exports (7 names) | same spec, runtime defined-check | Enforced for names only, not types |
| Library types (`ProvenanceReport`, `ComparisonReport`, `Outcome`, `Headline`, "and the types they use") | nothing | Unenforced (G4) |
| Exit codes 0/1/2 | CLI specs elsewhere, not tied to the policy | Indirectly enforced |
| "Breaking" heading in CHANGELOG and `report_version` bump on break | nothing (only that the policy text contains the words) | Unenforced |
| "earlier schema stays in package" | gap-free numbering test | Weakly enforced |
| Failed MCP call returns `{ "error": "..." }` | `mcp-compare.spec.ts` | Enforced |
| "The three report shapes" are stable, but only two have exported types | nothing | Inconsistent (G1) |

## 2. Consistency across surfaces

- Names, headline and change values, `report_type`, `report_version: 1`, `conclusive: false`, NOTICE and PROHIBITED_USES text: identical across library, CLI JSON and MCP. Good.
- Exit codes: docs (README table, site "Exit codes", help text line 31-34, STABILITY) agree with behaviour.
- Failure shape differs per surface (G3): library `{ok:false, side, reason}`; CLI stderr `rendercheck: unusable input: original: <reason>` and nothing on stdout even with `--json`; MCP error `{ "error": "The original image is unusable: <reason>" }` (side only in prose); MCP for a load refusal: `The original image was refused: ...`; check_provenance error has no side prefix.
- `check_provenance` returns outcome `invalid` as a normal result; `compare_provenance` and the CLI treat `invalid` as failure. Documented in the schema description of `side_outcome`, so consistent in docs, but a user comparing the two tools sees opposite treatment of the same file.
- `structuredContent` is returned by `compare_provenance` but not by `check_provenance` (`server.ts:131` vs the check_provenance handler returning `text(r)` only). Neither declares an `outputSchema`.
- Help text line 27: `--quiet  provenance: hide the exit-code reminder`; it does not say it also applies to `provenance diff` (it does: diff.ts:99,181).
- Library vs CLI: folder mode, `comparePair`, `FolderReport`, `FolderPairEntry`, `SummaryCounts` live in `src/cli/diff.ts`/`folder.ts` and are not exported from `@rendercheck/sdk/provenance` (verified: `grep -c FolderReport dist/provenance/index.d.ts` = 0). A library user can validate the folder schema but cannot produce or type it.
- Site: `pages/Provenance.tsx` documents exit codes, JSON fields, folder mode and limits correctly; it does not mention the schemas, STABILITY.md or the library import path (grep of `pages/*.tsx` for `schema`, `STABILITY`: only schema.org JSON-LD). `public/llms.txt:22` and the README do.

## 3. Gaps

### G1 (medium) Folder report has no library surface or exported type
- Missing: `FolderReport`, `FolderPairEntry`, `SummaryCounts`, a folder/pair compare function are CLI-internal. STABILITY.md says the three report shapes are stable and lists "types of the reports" but the folder shape has no type.
- Evidence: `src/cli/diff.ts:117-150` define them; `src/provenance/index.ts` exports limits, report, load, compare, assess only; `dist/provenance/index.d.ts` has no `FolderReport`.
- Impact: TypeScript integrators who parse `--json` folder output must hand-write the type or generate it from the schema; the library path cannot do batch comparison without re-implementing pairing and sanitising.
- Fix: move `FolderReport`, `FolderPairEntry`, `SummaryCounts` types to `src/provenance/compare.ts` (types only, no fs) and export; optionally export `comparePair(bytesOrLoad)`-style helper that takes reports. Keep `fs` use in `src/cli/folder.ts` (import guard allows only load.ts and folder.ts). Acceptance test: extend `stability-policy.spec.ts` with a type-level check (`expectTypeOf`) that every key in `schemas/provenance-folder-comparison.v1.schema.json` `required` exists on the exported type; add `FolderReport` to STABILITY "Library exports".

### G2 (medium) Schemas check shape but not the structural invariants they describe
- Evidence (ajv strict, run by me): a comparison with `headline: "lost"`, original `no_provenance_found`, processed `ai_claim_in_metadata`, a `changed` signal with no `differs`, no `original`/`processed`, validates: true. A folder pair `{path, headline:"unusable"}` without `side`/`reason` validates: true. The spec/README say `differs` is on every `changed` entry, `side` and `reason` on every unusable pair, `original` on `lost`, `processed` on `added`.
- Impact: integrators who rely on the schema to trust a payload (CI gates, agents) get no guarantee for the fields they most need to branch on.
- Fix: add `if/then` to `signal_change` (`change: changed` requires `differs`, `original`, `processed`; `lost` requires `original`; `added` requires `processed`; `kept` requires both) and to folder `pair` (`headline: unusable` requires `side`, `reason`; otherwise forbids them is optional). Keep additionalProperties open. Acceptance: new cases in `schemas-comparison.spec.ts` / `schemas-folder.spec.ts` that remove `differs` or `side` and expect failure; all existing samples still validate. Adding `if/then` constrains values, not names; per STABILITY this is not a version bump, but note it in CHANGELOG under Changed.

### G3 (medium) Failure is not machine readable on the CLI and loses `side` on MCP
- Evidence: `src/cli/diff.ts:103` writes `unusable input: <side>: <reason>` to stderr only; `--json` prints nothing on stdout (spec requires stdout to hold only the report, so this is by design). `src/mcp/compare.ts:55` throws `The ${side} image is unusable: ${reason}`; the MCP result is `{ "error": string }`, `side` embedded in prose. Library returns structured `CompareFailure`.
- Impact: an agent or script cannot reliably branch on which side failed or why without parsing wording that STABILITY explicitly says may change ("Wording ... reason ... can be improved"; error object "not covered").
- Fix: for MCP, return `{ error, side, reason }` (additive field, allowed by the policy) and use `structuredContent` for errors; for the CLI, with `--json`, print `{ "error": ..., "side": ..., "reason": ... }` to stderr (not stdout) in a documented shape, or document that stderr is not parsable. Add a fourth tiny schema or a `$defs/failure` to the comparison schema. Acceptance: `mcp-compare.spec.ts` asserts `side` is `original` or `processed` for the three unusable scenarios.

### G4 (medium) STABILITY.md promises that no test backs
- Evidence: see table 1e. No test checks that exported types named in the policy exist (type exports vanish at runtime, so `stability-policy.spec.ts` "Library exports" checks only 7 runtime names). No test or script checks that a diff of the schemas, MCP snapshot or `--help` flags from the previous tag comes with a `### Breaking` CHANGELOG entry or a `report_version` change. The "earlier schema stays" test only checks numbering is gap-free.
- Impact: the "stable" label can silently go stale; a field rename could ship in a patch with all tests green provided the schema is edited with it.
- Fix: (a) add a type-level test importing `ProvenanceReport, ComparisonReport, Outcome, Headline, Signal, SignalChange, CompareFailure` from `src/provenance`; (b) commit a golden copy of each v1 schema under `__tests__/provenance/golden/` and fail when the published v1 file differs without `report_version` changing or without the diff being additive-only (property names and enum values of the golden must be a subset); (c) a release-workflow step that fails when `schemas/*.v1.*` changed vs the last tag and CHANGELOG has no Breaking heading. Acceptance: deliberately renaming `claim_kind` in the schema fails (b).

### G5 (medium) Folder gate cannot catch the failures a pipeline most likely has
- Evidence: `src/cli/diff.ts:196-200` (unusable never meets a gate) and `pairFolders` (unmatched files never meet a gate); both are deliberate and documented (README "Unusable pairs never meet a gate", "Pairing limit"). I reproduced: original `d.png` vs empty processed `d.png` and an unmatched `c.png` with `--fail-on lost` still exit 1 only because `a.png` is lost; with those two alone it would exit 0.
- Impact: a CI step that drops, renames (`e.png` to `e.jpg`) or corrupts outputs passes `--fail-on lost`. The gate answers "was a readable claim removed", not "was the claim preserved for every input", and the only mitigation is for the user to read `summary_counts`.
- Fix: add an opt-in `--fail-on-unpaired` / `--strict` (name to decide) for folder mode that exits 1 when `unusable + only_in_original > 0`, documented as a separate gate; do not change the defaults (STABILITY, spec). Files: `src/cli/args.ts`, `diff.ts`, usage text, README folder section, schema unaffected. Acceptance: new scenario in provenance-cli spec and test: folder with one empty processed file and `--strict` exits 1.

### G6 (low) Site omits the integration surface
- Evidence: `pages/Provenance.tsx` section "Built to be embedded" lists exit codes and JSON fields but no link to the schemas, STABILITY.md, or `@rendercheck/sdk/provenance`; `pages/Developers.tsx` shows CLI/MCP only. Schemas are served at `https://getrendercheck.com/schemas/...` (verified 200, byte-equal) and named only in `public/llms.txt:22` and READMEs.
- Impact: a human integrator on the site has no path to the schema URLs the `$id`s promise.
- Fix: add a short "Schemas and stability" sub-section with three schema links and the STABILITY.md link in `pages/Provenance.tsx` (and a library import line); update `src/test/` site tests that guard banned wording. Acceptance: Provenance page test asserts the three `/schemas/` URLs are present.

### G7 (low) STABILITY link in the package README uses the old repository name
- Evidence: `packages/rendercheck/README.md:418` links `.../ParthibanRajasekaran/text-from-image/blob/main/packages/rendercheck/STABILITY.md`; the CHANGELOG 0.9.0 says the repo was renamed to `rendercheck`; `stability-policy.spec.ts` hard-codes the old URL in its regex, so the test enforces the stale link. Also `README.md:78` confirms the rename.
- Impact: relies on GitHub redirect; npmjs.com renders the link as is.
- Fix: change README line 418 and the regex at `stability-policy.spec.ts` (Policy ships and is linked) to `.../rendercheck/blob/main/...`. Acceptance: the test passes with the new URL and fails with the old.

### G8 (low) Library documentation is thin and the comparison version has no export
- Evidence: package README library section (lines 192-215) shows only `checkProvenance`. `compareReports`, the `CompareFailure` discriminant (`'ok' in result`), the `TypeError` thrown for malformed reports (`compare.ts:179-183`), `loadFile`, `loadBase64` are in STABILITY's stable list and undocumented elsewhere. `REPORT_VERSION` is the provenance report's version; `COMPARISON_REPORT_VERSION` is not exported (`dist/provenance/index.d.ts:132` declares it, not in the export list), so a library user cannot assert the comparison version.
- Fix: add a 15-line `compareReports` example to the README (handle `result.ok === false`), export `COMPARISON_REPORT_VERSION` and add it to STABILITY. Acceptance: README example compiled in a doc test; stability-policy list includes the new name.

### G9 (low) Help text for `--quiet` and exit-1 semantics is provenance-only
- Evidence: `rendercheck --help` line 27 `--quiet  provenance: hide the exit-code reminder on standard error`; diff also honours it, and in folder mode also hides the unusable-pairs line (`diff.ts:198`), which is a safety note users may not expect `--quiet` to hide.
- Fix: word help as `provenance, provenance diff` and state the folder note; keep unusable-pair note on stderr even with `--quiet` only if the spec is changed (spec currently says `--quiet` hides it, so only the help text changes). Acceptance: `stability-policy` help assertions updated.

### G10 (low) Gate fires on unreadable-signal losses
- Evidence: README says `lost` may be an unreadable signal and to check warnings, but `--fail-on lost` exits 1 for it with no distinction (`gateMet(args.failOn, report.headline)` ignores `warnings`).
- Impact: false failure on a damaged manifest; arguably correct (fail closed). Not a spec violation.
- Fix: document in README under exit codes that the gate looks at the headline only, or add a distinct output line on stderr when the gate fires with warnings. Acceptance: README sentence plus one test.

### G11 (low, Unverifiable here) npm tarball of the published 0.9.1
- I did not run `npm view` or download the published tarball; `schemas-package.spec.ts` proves the local `npm pack` is correct, not what is on the registry.

## 4. Fine but undocumented

- Folder pairing top-level directory arguments follow symbolic links (`isDirectory` uses `statSync`, `folder.ts:97`), while contents are not followed; README says "Symbolic links are not followed" without this nuance.
- `compare_provenance` accepts mixed path/base64 per side (documented in README and tool description).
- A file named `.png` has no extension and is skipped, counted in `skipped` (`folder.ts` IMAGE_EXT comment).
- The comparison `original.outcome`/`processed.outcome` can never be `invalid`, yet the enum keeps it (documented in the schema description).
- The comparison is deterministic and linear in signals (Queues class), not described anywhere.
- Usage log is skipped for exit 2 on diff, and the log holds only headline/pairs/duration (spec and `RENDERCHECK_NO_USAGE_LOG`).

## 5. Documented but not true (or not fully)

- STABILITY.md "Library exports ... and the types of the reports (`ProvenanceReport`, `ComparisonReport`, `Outcome`, `Headline` and the types they use)": true for those, but the folder report type does not exist in the library, and the policy opens with "the three report shapes" (G1).
- README `[STABILITY.md](.../text-from-image/...)`: points at the pre-rename repo path (G7). Works through redirect only.
- Schema titles and descriptions state the JSON "printed by ... --json ... returned by the MCP tool", true; but the descriptions of `signal_change.change` ("changed: ... named in differs") and folder `side`/`reason` ("Present on an unusable pair") describe invariants the schema does not enforce (G2).
- STABILITY "When it goes up, the schema file of the earlier version stays in the package": no current test can fail for the real risk (deleting v1 when v2 is added), only the gap check.
- No false claim found in exit codes, headlines, gates, limits or MCP behaviour: all of those reproduced.

## 6. Counts (by requirement)

Met: 13 (comparison) + 15 (CLI diff) + 4 (MCP compare) + 7 (schemas) = 39. Partly met: 2 (Stability policy requirement; STABILITY promises vs enforcement). Not met: 0. Unverifiable: 1 (registry tarball).
