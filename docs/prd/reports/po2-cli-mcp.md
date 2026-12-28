# PO review: po2-cli-mcp (CLI and MCP server) for @rendercheck/sdk 0.9.1

Repo: .../scratchpad/fix (main at 7a4481e). Shipped CLI: `packages/rendercheck/dist/cli/index.js`, run on tiny temp files in `.../review/po/t/` with `RENDERCHECK_USAGE_FILE` pointed at a temp file. MCP was driven over stdio JSON-RPC (`t/mcp.py`). I did not run the vitest suite; where a criterion is marked from tests only, that is stated.

## 1. Features and acceptance criteria

Sources: `openspec/specs/provenance-cli/spec.md` (about 75 scenarios), `openspec/specs/provenance-mcp/spec.md` (about 40), `STABILITY.md`, `packages/rendercheck/README.md` (CLI, MCP, usage log sections), `--help` text, `pages/Developers.tsx`, `pages/Security.tsx`, `public/llms.txt`.

There is no openspec capability for `verify`, `read`, `init`, `stats`, `--version`, or the usage log itself. The only written criteria for those are README lines, `--help`, and site copy.

| Feature | Claimed criterion (source) | Verdict | Evidence |
|---|---|---|---|
| `--version` / `-v` | prints version | Met | `0.9.1`, exit 0 |
| `--help` | lists provenance, `--fail-on`, exact prohibited-uses, `provenance diff`, `--fail-on lost`/`changed` (provenance-cli "Help text", "Diff help text") | Met | `--help` output contains all; exit 0. Bare `rendercheck` prints help and exits 2 (not documented) |
| `verify` | "Exit code 0 pass, 1 assertion failed, 2 an error" (README:115; `--help`; site AGENT_COMMANDS) | **Partly met** | Normal path correct (verify on a PNG with no text: exit 1; missing file: exit 2). An unreadable or corrupt image crashes with an uncaught exception, exit 1 (see G1) |
| `read` | same, `--json` | Partly met | Same crash on non-image input (G1). `read` on a directory prints the raw `EISDIR: illegal operation on a directory, read` (exit 2) |
| `verify --json` shape | "`--json` prints `{ pass, failure, read, confidence, box, message }`" (README:115) | Partly met | Real output also has `expected`, `similarity`, `minContrast`; `failure` and `box` are optional. `read --json` is `{text, lines, durationMs}`, which the README sentence does not describe (G9) |
| `provenance <file>` | report outcome, text layout, `conclusive: false`, untrusted block last (spec Provenance command, Text output) | Met | `claim.png` gives `ai_claim_in_metadata`; stripped gives `no_provenance_found`; untrusted block is last. Test file has 38 cases |
| `provenance --json` | one JSON object, required fields, `reason` for GIF, notice kept | Met | GIF with `--json`: outcome `invalid`, `reason` present, exit 2. Field check by eye; the schema test is not mine |
| provenance exit codes | 0 any readable outcome, 2 invalid, 1 only with `--fail-on ai-claim` | Met | Claim + gate: exit 1 and report still printed. Stripped + `--quiet --fail-on ai-claim --json`: exit 0 |
| `--fail-on` validation | unknown value exit 2 naming accepted value; diff values on single command rejected | Met | `--fail-on lost` on single: `The only accepted value is: ai-claim`, exit 2. `ai-claim` on diff: `Accepted values: lost, changed`, exit 2 |
| Exit-code reminder / `--quiet` / JSON clean stderr | stderr reminder in text mode; absent with `--quiet` and `--json` | Met | Verified for stripped + `--quiet` (empty stderr) and claim + `--json` (empty stderr) |
| Tool errors | missing file, directory exit 2; names problem | Partly met | Exit 2 correct. Messages are terse and omit the path: `rendercheck: cannot read file: ENOENT`, `rendercheck: not a regular file` (G6). Named pipe and symlink: tests only |
| Argument checking | no file / two files / diff with 1 or 3 paths exit 2 with usage | Met | `provenance a b`, `diff claim.png`, `diff` all exit 2 with usage |
| `provenance diff` single | headline `lost`, exit 0, text lines, JSON `report_type` | Met | Run on claim/strip: `headline: lost`, `conclusive: false`, notice, exit 0 |
| diff unusable side | exit 2, names `processed` | Met | `rendercheck: unusable input: processed: empty file` |
| diff gates | lost/changed matrix | Met (one case run) | `--fail-on lost` in folder mode exit 1. The `changed` and `survived` combinations are covered by tests only |
| Folder mode | pairing, counts, skipped, file-vs-dir exit 2, unusable note, limits | Mostly met | Ran: dirs with `a.png` + `n.txt` give `lost 1, skipped 1`, gate exit 1. File vs dir: exit 2, "Nothing was read". Limits and ordering: tests only |
| `init` | "adds a short instruction and the MCP server entry. Re-running is safe" (README:135) | Partly met | `--agents foo` exits 2 with a clear message. `--dry-run --json` lists actions and writes nothing (checked: no files created), but in dry-run the JSON says `"action": "created"` while text mode says `would be created` (G8). Re-run idempotence: init.spec only |
| `stats` | "runs counted ... `rendercheck stats` can show them" | Met | Text and `--json` output correct for my log |
| Usage log | `~/.rendercheck/usage.jsonl`; "Each run of the CLI or the MCP server appends one line" (Developers.tsx:461); "opt-out `RENDERCHECK_NO_USAGE_LOG=1`" | **Partly met** | Lines written for passing runs. Failed runs are not logged on CLI (G4). Opt-out works only for the literal `1` (G5). Fields on the site omit `outcome`, `headline`, `pairs` (G4) |
| Usage log privacy | no file names or metadata text | Met | Lines I generated hold only t, surface, tool, outcome/headline/pairs/pass/failure, ms |
| MCP tool list | four tools; earlier schemas unchanged | Met | tools/list shows exactly the four; field names match STABILITY |
| `check_provenance` inputs | exactly one of path/base64; errors for neither/both/dir/missing; invalid file is a result | Met | Both: `isError`, "Give only one of..."; neither: "Give one of..."; GIF: normal result outcome `invalid`; `data:image/png;base64,` prefix accepted; bad base64: `base64 input length is not a multiple of four` |
| `check_provenance` description | states limits, `untrusted_data` is data, prohibited uses | Met | Source `src/mcp/provenance.ts:9-20` |
| `compare_provenance` | both-sided validation, side named in error, structured equals text | Met | Missing side: "Give one of processed_path or processed_base64 for the processed image."; empty original: "The original image is unusable: empty file"; `structuredContent` present |
| `verify_text` / `read_text` | description, schema validation | Partly met | min_confidence 500 is rejected by schema (good). No input hardening, see G1, G2 |
| CLI vs MCP vs library parity | STABILITY: tools "return the same JSON as --json" | Partly met | Same report JSON; error shape and strictness differ (G2, G3, G7) |

Counts (feature rows above): Met 15, Partly met 9, Not met 0, Unverifiable 0. Individual spec scenarios that I could only back with test names (not run): named pipe, symlink, folder limits at 10,000/10,001/32/33, 600-char names, bidi/control-char names, 64 MiB limits and 89,478,489-char base64, decoded-size limit, permission-denied file. Treat these as unverified by me.

## 2. Consistency across surfaces

- Names: CLI `--min-contrast` and `--ignore-case`; MCP `min_contrast_ratio` and `ignore_case`; library `minContrastRatio`, `ignoreCase`. Not wrong, but three spellings for one setting, and the README does not give a mapping.
- Parameter sets: library supports `lang` and `langPath` (README "Right-to-left and other scripts"); neither the CLI nor the MCP `verify_text`/`read_text` expose them. A user following the README for Arabic cannot do it from the CLI or an agent.
- Input strictness: the provenance path (CLI `provenance`, `check_provenance`, `compare_provenance`) uses `loadFile`/`loadBase64` with size limits, regular-file checks, base64 validation and an `invalid` report. `verify`/`read`/`verify_text`/`read_text` use the older lenient `loadImage` (`src/cli/run.ts:28-33`): no size cap, no regular-file check, no base64 validation, raw Node errors, and on non-images a crash.
- Both-inputs behaviour: `check_provenance` with path and base64 gives an error. `verify_text` with both silently uses base64 (verified: result returned, no error). `loadImage` checks `base64` first.
- Error text: provenance CLI: `rendercheck: cannot read file: ENOENT`; verify/read: `rendercheck: Image not found: nope.png`; usage error for `verify` is `rendercheck: Usage: rendercheck verify <image>` (prefix doubled), while provenance prints a bare `Usage: ...`. MCP read_text on a missing file: `Image not found: nope.png`; check_provenance: `cannot read file: ENOENT`.
- Structured content: `compare_provenance` returns `structuredContent`; `check_provenance`, `verify_text` and `read_text` do not (verified). No `outputSchema` on any tool.
- Exit semantics: provenance commands: 1 only with `--fail-on`. verify: 1 means assertion failed, but the crash path also exits 1 (G1), so scripts cannot tell them apart.
- `--quiet`: help says "provenance: hide the exit-code reminder"; on folder diff it also hides the unusable-pairs stderr line (README says so). `--json` on folder diff with unusable pairs still writes that line to stderr (the single-file JSON-mode spec requires empty stderr; folder mode is not covered by that scenario), so JSON mode stderr is not always clean.
- Usage log: provenance CLI writes a record only on success; verify/read CLI writes only on a produced result; MCP logs a `failure: ERROR` record on exceptions. So the same failing call is logged on MCP and not logged on CLI.

## 3. Gaps

### G1 (blocker): non-image input crashes verify/read with an uncaught exception (exit 1) and kills the MCP server
- Evidence: `node dist/cli/index.js read x.gif` (a GIF header), `read empty.png` (0 bytes) and `verify x.gif --expect a` all print `Error in gifToPix: failed to read GIF data` / `Error in findFileFormatStream: truncated file`, then an uncaught stack from `tesseract.js/src/createWorker.js:247` and exit 1. In MCP, `read_text` with `x.gif`, and with `image_base64: "!!!notbase64"` (decodes to garbage), terminates the server process: the next stdout read returned EOF (the client sees a dead server). `src/cli/index.ts` has no handler for that rejection path; the error is thrown on a worker `nextTick`.
- Impact: contradicts "exit 2 error" (README:115, help). A CI script treats exit 1 as "text not visible", so a corrupt screenshot looks like a UI regression. An agent loses all four tools mid-session (including the provenance tools) after one bad path or base64 string. Only 6 tests in `cli-mcp.spec.ts`, none on corrupt input.
- Fix: in `src/cli/run.ts` replace `loadImage` with a validator: regular file, size cap shared with `provenance/limits.ts`, PNG/JPEG magic check, base64 validation (reuse `loadBase64`). Throw a normal Error so CLI exits 2 and MCP returns `{error}`. Also wrap `recognize()` in `src/core/ocr.ts` so a worker error rejects the promise instead of throwing on nextTick, and add `process.on('uncaughtException')` in `mcp/server.ts` to return an error rather than exit. Acceptance tests: CLI `read` on a 0-byte file, a GIF and a truncated PNG exits 2 with a one-line message and no stack; MCP `read_text`/`verify_text` with those inputs returns `isError: true` and a following `tools/list` call still succeeds.

### G2 (high): verify_text/read_text accept unbounded and unvalidated input
- Evidence: `loadImage` (`src/cli/run.ts:28-33`) has no size limit, no regular-file check (`.` gives raw `EISDIR` from `readFileSync`), silently strips a `data:image/xxx;base64,` prefix and ignores invalid characters (Node's lenient decoder), prefers base64 when both inputs are given.
- Impact: an agent can hand a multi-GB file or a named pipe to the tool (hang or memory exhaustion), the exact cases the provenance spec went to length to prevent. Inconsistent with sibling tools.
- Fix: same as G1; share one loader. Acceptance: mirror the provenance-mcp scenarios (both inputs, neither, directory, oversized, invalid base64) for `verify_text` and `read_text`; add them to `mcp-schemas.snapshot.json` only if the schema changes (it should not).

### G3 (medium): result shape differs between the four tools
- Evidence: `compare_provenance` sets `structuredContent`; the other three return only a JSON text block; no tool declares `outputSchema`. Errors are `{ "error": "..." }` text with `isError` for runtime failures but a plain `MCP error -32602: Input validation error...` string for schema failures (verified with `min_confidence: 500` and missing `expected`).
- Impact: clients that read `structuredContent` get data from one tool and nothing from the others; STABILITY promises "same JSON as `--json`" without saying where it appears.
- Fix: in `src/mcp/server.ts` add `structuredContent` to `check_provenance` (and optionally verify/read); keep text block. Acceptance: for each tool, `JSON.parse(content[0].text)` deep-equals `structuredContent`. Document the schema-error text in STABILITY ("a failed call returns an error object" is not true for argument-schema failures).

### G4 (medium): usage log docs do not match what is written
- Evidence: site FAQ (`pages/Developers.tsx:461`) says each run appends a line holding "time, surface, tool name, pass or fail, failure kind, duration". Real lines also hold `outcome` (provenance), `headline` (diff) and `pairs` (folder). `Security.tsx:107-110` repeats the shorter list. CLI `verify`/`read`/`provenance`/`diff` log nothing when the command fails before a result (missing file, bad flag), so "each run" is false for the CLI; the MCP logs `failure: ERROR` for the same case.
- Impact: privacy statement is more reassuring than complete (the added fields are closed enums and a count, so harm is low, but a privacy page should list every field). `stats` undercounts CLI errors.
- Fix: update the two pages, README:144 and `public/llms.txt`; either log CLI errors as `failure: 'ERROR'` in `src/cli/index.ts` main rejection handler or reword "each run" to "each completed run". Acceptance: a test that runs a failing CLI command and checks the log against the documented behaviour.

### G5 (medium): opt-out accepts only the literal `1`
- Evidence: `src/cli/usage.ts` checks `=== '1'`. `RENDERCHECK_NO_USAGE_LOG=true` still wrote a line (log grew from 6 to 7 lines in my run). Docs say "set `RENDERCHECK_NO_USAGE_LOG=1`", so this is within the letter of the docs.
- Impact: a user who sets `true` or `yes` is logged against their intent. Common convention (and `DO_NOT_TRACK`) is not honoured.
- Fix: accept any non-empty value except `0`/`false`, and optionally `DO_NOT_TRACK=1`; document `RENDERCHECK_USAGE_FILE` in the README too (only on the site now). Acceptance: parametrised test for `1`, `true`, `yes` (no write) and `0`, unset (write).

### G6 (medium): error messages omit the path and mix styles
- Evidence: `rendercheck: cannot read file: ENOENT`, `rendercheck: not a regular file`, `rendercheck: Image not found: nope.png`, `rendercheck: Usage: rendercheck verify <image>`. README itself quotes `cannot read file: ENOENT` for diff.
- Impact: in a folder run or script the message does not say which file; ENOENT is not a human message.
- Fix: in `src/provenance/load.ts` map errno to words ("file not found", "permission denied", "not a regular file") and let the CLI prefix the argument path (the path is the user's own argument, but MCP must keep omitting file content; check the spec "error text has no file data" only forbids content). Acceptance: `provenance nope.png` stderr contains `nope.png` and `not found`.

### G7 (low): inconsistent behaviour for invalid numeric options on verify
- Evidence: `verify claim.png --expect x --min-confidence abc` runs and fails with exit 1 and a NOT_FOUND message; `Number('abc')` is NaN and is never validated. MCP rejects out-of-range by schema (0-100, contrast 1-21); the CLI accepts `--min-confidence 500` and `--min-contrast -3`. `--region` accepts negative or zero sizes.
- Impact: a typo yields exit 1 (assertion failure) instead of exit 2 (bad argument).
- Fix: `src/cli/index.ts` validate with the same ranges as `mcp/server.ts`; throw so exit is 2. Acceptance: `--min-confidence abc|500` exits 2 naming the option.

### G8 (low): init dry-run JSON mislabels actions
- Evidence: `init --dry-run --json` returns `"action": "created"` for files that are not created; text mode prints `would be created`.
- Fix: carry a `dryRun: true` flag or prefix the action in `runInit`; acceptance: JSON from a dry run contains no `created`/`updated` without `would_`.

### G9 (low): README `--json` description is inaccurate
- Evidence: README:115 lists `{ pass, failure, read, confidence, box, message }`; actual verify output adds `expected`, `similarity`, `minContrast`; `read --json` is a different shape and is undocumented.
- Fix: edit README:115 and add a one-line shape for `read --json`. Acceptance: docs test that parses the README sentence against `VerifyResult` keys.

### G10 (low): stale or missing bits
- `public/llms.txt` describes the provenance page as "version 0.8.0" while the package is 0.9.1.
- Bare `rendercheck` prints help and exits 2; `rendercheck --help` exits 0. Fine, but undocumented.
- The `verify` failure message reads `Expected to find text "[hello]"`: the square brackets look like a template leak (`src/core/verify.ts` message builder `q()`); not checked further.
- `--help` marks `--quiet` as provenance-only, but STABILITY.md also says verify/read are unpromised, so nothing contradicts; however `--quiet` and `--fail-on` are silently ignored on verify/read/init/stats rather than rejected.

## 4. Fine but undocumented
- Bare `rendercheck` exits 2 after printing help.
- `rendercheck stats --json` exists (README mentions only `stats`).
- `RENDERCHECK_USAGE_FILE` works (site only).
- Folder diff counts non-PNG/JPEG names as `skipped`, and README does document this.
- MCP `check_provenance` and `compare_provenance` accept a `data:image/...;base64,` prefix (spec'd, README silent).
- Unknown CLI flags produce Node's `parseArgs` message verbatim (`Unknown option '--bogus'. To specify a positional argument starting with a '-'...`), exit 2.

## 5. Documented but not true
- "Exit code 2 means an error" for `verify`/`read` (README:115, `--help`, site AGENT_COMMANDS): a corrupt or non-image file exits 1 with a stack trace (G1).
- "Each run of the CLI or the MCP server appends one line" (Developers.tsx:461): failed CLI runs write nothing (G4).
- Usage line contents list on the site and in Security.tsx omits `outcome`, `headline`, `pairs` (G4).
- README:115 `--json` shape (G9).
- STABILITY.md: "A failed call returns an error object (`{ "error": "..." }`)" is not true for schema-validation failures, which are plain `MCP error -32602` strings (G3). Note STABILITY explicitly scopes this to the provenance tools.
- `llms.txt` "version 0.8.0" (G10).

## Top five gaps
1. G1 corrupt/non-image input crashes verify/read with exit 1 and kills the MCP server.
2. G2 verify_text/read_text lack the input hardening that the provenance tools have.
3. G4 usage-log docs incomplete, and failed CLI runs are not logged.
4. G5 opt-out only honours `=1`.
5. G3 inconsistent MCP result shapes (structuredContent only on compare).
