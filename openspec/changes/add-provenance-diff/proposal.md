# Proposal

## Why

Images lose their metadata when they are resized, re-encoded or uploaded. Teams that must label or preserve an AI claim (for example under the EU rules on marking AI-generated content) have no offline way to ask "did the claim in the original survive my pipeline?". Today they would run `rendercheck provenance` twice and compare two reports by hand, which invites mistakes and over-reading: a missing claim is not evidence about how an image was made. A comparison that is built from the same honest reader, with the same wording rules, answers the question without claiming more than the metadata shows.

## What Changes

- Add `rendercheck provenance diff <original> <processed>`. It reads both files with the existing provenance reader and prints a comparison report. The headline is exactly one of `survived`, `changed`, `lost` or `nothing_to_preserve`.
- Below the headline, list every signal as `kept`, `changed`, `lost` or `added`.
- Add a folder mode: when both arguments are directories, files are paired by relative path, unpaired files are listed on both sides, and a summary counts each headline.
- Add the opt-in gates `--fail-on lost` and `--fail-on changed`. Exit codes keep the rules of the `provenance` command: 0 for any report, 2 for an unusable input or a tool error, 1 only with the gate.
- Add the MCP tool `compare_provenance` for one pair of images (path or base64 for each). Folder mode is CLI only.
- Keep every existing promise: offline, PNG and JPEG only, metadata only, no signature validation, `conclusive` always false, the fixed notice and prohibited-uses text, banned wording, and the same size and text limits.
- `nothing_to_preserve` never means "made by a person". It only means the original's metadata made no AI claim.
- Out of scope: a standalone batch audit, policy files, SARIF output, comparing more than two files, and any use of pixels.

## Capabilities

### New Capabilities

- `provenance-comparison`: how two provenance reports are compared. It owns the four headlines, the way signals are matched, the comparison report and its fixed wording, and the rule for unusable inputs.

### Modified Capabilities

- `provenance-cli`: adds the `diff` form of the command (single pair and folder mode), its output, gates, exit codes, file-name handling and usage record. The argument-checking requirement is changed so that `diff` followed by more words selects the new form.
- `provenance-mcp`: adds the `compare_provenance` tool, its inputs, results, description and usage record.

## Impact

- New code: a pure comparison module under `packages/rendercheck/src/provenance/` (no file access), a folder walker and the `diff` command under `src/cli/`, and the new tool under `src/mcp/`. The only new file-system code lives in `src/cli/`, so the rule that only `load.ts` reads files inside `src/provenance/` still holds.
- `UsageEvent` in `src/cli/usage.ts` gains an optional headline field.
- The MCP schema snapshot gains one tool, and the schemas of the existing three tools stay identical.
- Docs: the package README, the CHANGELOG and the Developers page get a section on the new command and tool.
- No new runtime dependency. No network access. No change to the `provenance` report or its `report_version`.
- No existing valid call changes meaning. `rendercheck provenance diff` with nothing after it still reads a file named `diff`. Only `diff` followed by more words selects the new form, and that form was a usage error before.
