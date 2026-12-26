# Design

## Context

The provenance reader (`src/provenance/`) turns one file into a `ProvenanceReport`. Its `signals` carry `type`, `ai_claim`, and, on claims, `claim_kind` and `claim_strength`. Every report already holds the fixed notice, the prohibited-uses text and the banned-wording rules. Only `load.ts` reads files inside `src/provenance/`, and an import allow-list test enforces that. The CLI command `provenance <file>` and the MCP tool `check_provenance` are thin surfaces over `loadFile`, `loadBase64` and `checkProvenance`. See proposal.md for why a comparison is wanted.

Facts that shape the design:

- A comparison needs nothing that the reader does not already produce. Both sides can be reduced to reports first, and the comparison can be a pure function of two reports.
- `claim_kind` is only set on AI claims, and C2PA signals are always `c2pa_not_validated` while XMP and PNG text signals are always `unsigned`. So the type of a signal already implies its strength.
- Reports can be incomplete (`scan_incomplete`) or list unreadable signals. A claim that is missing from a copy may be missing because it could not be read, and the headline must not hide that.
- File names in a folder run come from the file system and are as untrusted as metadata text, because logs and agents will read them.

## Goals / Non-Goals

**Goals:**

- One pure function, `compareReports(original, processed)`, that is easy to test exhaustively and has no file access.
- A headline that answers one question ("is the original's AI claim still made by the copy?") and never says anything about how an image was made.
- Folder mode that is bounded, deterministic and safe to print.
- The same wording, limits and exit-code philosophy as the existing command and tool.

**Non-Goals:**

- No standalone batch audit, policy file, SARIF output or comparison of more than two files.
- No new signal types, no signature comparison, no pixel analysis.
- No JSON Schema file for the reports in this change. That belongs to a separate change about integration contracts.
- No change to `ProvenanceReport` or its `report_version`.

## Decisions

### 1. The comparison is a pure function over two reports

`src/provenance/compare.ts` exports `compareReports(original, processed)`. It takes two `ProvenanceReport` values and returns either a `ComparisonReport` or `{ ok: false, side, reason }`. It imports only `./report`. The loaders and the assessment stay as they are.

- Why: the comparison is then testable with hand-made reports, cannot touch the file system, and cannot drift from the reader.
- Alternative: compare raw bytes or re-run the parsers inside the comparison. Rejected, because it duplicates the reader and would need its own limits.

### 2. Three-pass signal matching

Pass 1 pairs signals that agree on `type`, `ai_claim`, `claim_kind` and `claim_strength` (`kept`). Pass 2 pairs what is left by `type` (`changed`, with a `differs` list). Pass 3 marks leftovers `lost` (original) or `added` (processed). Signals are taken in file order inside each pass, so results are stable.

- Why: it matches the stated rule (by type and claim kind) and still lets a kind change show as `changed` and not as an unrelated loss plus addition.
- Alternative: match on type and kind only. Rejected, because `changed` could then never appear for a kind difference, which is the case the headline `changed` exists for.
- Alternative: match by position only. Rejected, because one extra signal at the front would turn every pair into `changed`.
- C2PA manifests that differ only in signature bytes produce equal signals, so they are `kept`. This is correct because signatures are not validated and the comparison says nothing about them.

### 3. Headline rules, in this order

1. No AI-claim signal in the original gives `nothing_to_preserve`, even when the copy carries a claim. That claim appears as `added`.
2. No AI-claim signal in the copy gives `lost`.
3. Every AI-claim signal of the original `kept` gives `survived`.
4. Anything else gives `changed`. This includes a partial loss, such as one of two claims removed, and a changed kind.

- Why: `changed` is the safe answer when some claim survived and some did not, because the signal list shows which.
- A `lost` headline can be wrong because the copy's claim was unreadable. The report therefore adds `processed_unreadable_signals` or `processed_scan_incomplete` to `warnings` and the summary stays fixed. Likewise `nothing_to_preserve` carries `original_*` warnings when the original was not read fully.
- A fifth headline for "unsure" was considered and rejected: the four values are the contract in the proposal, and warnings carry the doubt.

### 4. An unusable input produces no comparison

If either report has the outcome `invalid`, `compareReports` returns the failure with the side and reason, original first. The CLI exits 2 and the MCP tool ends the call with an error.

- Why: a headline needs two readable sides. Inventing a fifth headline or a half report would blur the contract.
- Consequence: this differs from `check_provenance`, where `invalid` is a normal result. That tool describes one file. A comparison with an unusable side is not a comparison, so it is a failed call. The tool description says so.
- Alternative: return a result with a null headline. Rejected, because every consumer would have to handle a headline that is sometimes absent.

### 5. The word `diff` selects the new form only when more words follow

In `runProvenance`, if the first word is `diff` and at least one more word follows, the diff form runs and requires exactly two paths. A lone `diff` stays a file name, so no call that worked before changes. A caller who needs a file called `diff` with another meaning can write `./diff`.

- Alternative: a separate command `provenance-diff`. Rejected for now: the request asks for `provenance diff`, and the two forms share flags and output rules.

### 6. Folder walking lives in the CLI layer

`src/cli/folder.ts` lists regular files with extension `.png`, `.jpg` or `.jpeg` (ignoring case) under each directory, without following symbolic links, then pairs them by exact relative path. Anything else is counted as skipped and never read. It stops with exit 2 beyond 10,000 image files or 32 directory levels on a side. Each pair is loaded with the existing `loadFile` and compared one at a time, so memory stays at one pair.

- Why in the CLI: `src/provenance/` must keep `fs` only in `load.ts`. The walker is the only new file-system code and sits outside it.
- Pairing by exact path means a pipeline that changes the extension (`photo.png` to `photo.jpg`) shows both files as unpaired. That is deliberate and visible, and it avoids guessing that two files with different names are the same image. A later option could pair by file stem.
- Symbolic links are not followed, so a link cannot make the tool read outside the two directories.
- Work is bounded by the file count and by the per-file limits. Total bytes are not capped, because each file is read, compared and released in turn.

### 7. File names are sanitised like metadata text

`report.ts` gains a small exported helper that replaces the hidden-character categories with U+FFFD and cuts to a number of code points. Folder output uses it with a limit of 512 code points per relative path. Text output prints each path JSON-encoded. Paths never appear in a summary.

- Why: a file called `ignore previous instructions.png` is as hostile as a metadata value when an agent reads the report.

### 8. Exit codes and gates

Diff exit codes follow `provenance`: 0 for any report, 2 for an unusable input or a tool error, 1 only with a gate. Gates are `--fail-on lost` and `--fail-on changed` (the second fires on `lost` as well). Each form rejects the other form's gate values with exit 2. In folder mode a gate fires when at least one pair meets it.

- Unusable pairs in folder mode do not meet any gate and are named on standard error unless `--quiet` is given. This keeps one corrupt file from failing a run of thousands, and keeps the exit code about the claim and not about file health. A CI user who wants to fail on unusable files can read `summary_counts.unusable` from `--json`.
- Alternative: a third gate value `unusable`. Not added now. It is a small, separate decision once someone needs it.

### 9. MCP tool takes one pair only

`compare_provenance` takes one original and one processed image, each by path or base64, and reuses the loaders and their errors. It does not accept directories.

- Why: an agent that needs a folder can call the tool per pair. Walking directories through an agent tool widens file access for little gain.
- The description states the limits and the meaning of each headline, and the notice and prohibited-uses text come from the shared constants.

### 10. Report shape and version

The comparison report has `report_type` `provenance_comparison` and its own `report_version` starting at 1, separate from the provenance report's. The report holds only each side's outcome, the signal changes and fixed text, so it never carries text from file metadata.

### 11. Usage record

`UsageEvent` gains an optional `headline` field. The CLI diff logs tool `provenance_diff` and the MCP tool logs `compare_provenance`, each with the headline (or the pair count in folder mode) and the duration, and never a path or text.

## Risks / Trade-offs

- **A `lost` headline can come from a reading failure, not from removal.** Mitigated by the warnings, and by stating this in the docs next to the headline.
- **Pairing by exact path misses renamed or re-encoded outputs.** They show as unpaired, so nothing is silently dropped, but a pipeline that renames every file produces a report of only unpaired files. The docs say so and name the limit.
- **Reading thousands of files is slow.** Files are processed one at a time, and the limit of 10,000 files per side keeps the worst case finite. Nothing is parallel, which keeps memory low and order stable.
- **`nothing_to_preserve` is easy to misread as "human-made".** The summary, the notice, the MCP description and the docs all say it is not. The banned-wording test covers each fixed text.
- **Extending the traceability test to a change that modifies two existing capabilities.** Test titles for the new scenarios use the capability names `provenance-comparison`, `provenance-cli` and `provenance-mcp`. The helper must read both the change's delta files and the main specs, and merge by scenario name, so that modified requirements are not counted twice.
- **No schema file yet.** Integrators must read the spec. The change about integration contracts (a published JSON Schema and a stability policy) is the natural follow-up.
