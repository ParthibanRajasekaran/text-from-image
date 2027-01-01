# RenderCheck CLI Reference

Command-line reference for `@rendercheck/sdk` (`rendercheck`). Every command runs locally and offline with no network requests.

For Playwright and Cypress APIs, see [README.md](README.md). For provenance stability guarantees and JSON schemas, see [STABILITY.md](STABILITY.md).

## Invocation

Run without installing globally:

```bash
npx @rendercheck/sdk <command> [options]
```

Or run directly when installed in the project or globally:

```bash
rendercheck <command> [options]
```

Pass `--` to end option parsing when a file path starts with `-`:

```bash
rendercheck provenance --json -- --file.png
```

Running `rendercheck` with no command prints the help text and exits with code `2`.

## Global options

| Flag | Short | Description |
| --- | --- | --- |
| `--help` | `-h` | Print usage and options, then exit `0`. |
| `--version` | `-v` | Print the package version, then exit `0`. |

## Commands overview

| Command | Purpose |
| --- | --- |
| `rendercheck verify <image> --expect <text>` | Check whether text is visible and readable in a screenshot. |
| `rendercheck read <image>` | Read all visible text from a screenshot with OCR. |
| `rendercheck provenance <file>` | Read AI-provenance metadata from a PNG or JPEG (metadata only). |
| `rendercheck provenance diff <original> <processed>` | Compare provenance metadata between two files or two folders. |
| `rendercheck mcp` | Start the Model Context Protocol (MCP) server over stdio. |
| `rendercheck init` | Configure AI coding agents in the current repository to use RenderCheck. |
| `rendercheck stats` | Print summary counts from the local usage log. |

## `rendercheck verify`

Check that expected text is visible in a PNG or JPEG screenshot using local OCR (Tesseract.js, English data bundled).

```bash
rendercheck verify <image> --expect "<text>" [options]
```

### Options

| Flag | Value | Default | Description |
| --- | --- | --- | --- |
| `--expect` | `<text>` | required | Text that must be visible. |
| `--ignore-case` | none | off | Match upper and lower case loosely. |
| `--exact` | none | off | Require the region text to equal `--expect`, not just contain it. |
| `--min-confidence` | `<0-100>` | `80` | Minimum OCR confidence (decimal number from `0` to `100`). |
| `--min-contrast` | `<ratio>` | off | Minimum WCAG contrast ratio (decimal number from `1` to `21`, for example `4.5`). |
| `--region` | `<x,y,w,h>` | whole image | Check only this rectangle in image pixels (`width` and `height` must be greater than `0`, and part of it must lie inside the image). |
| `--json` | none | off | Print the result as JSON instead of a `PASS`/`FAIL` line. |

Other recognized flags such as `--quiet` and `--fail-on` are ignored by `verify`.

### Exit codes

- `0`: Assertion passed.
- `1`: Assertion failed (`NOT_FOUND`, `LOW_CONFIDENCE`, or `INSUFFICIENT_CONTRAST`).
- `2`: Error (missing or invalid image, image larger than 64 MiB, missing or empty `--expect`, non-numeric or out-of-range option, invalid or out-of-bounds `--region`, or unknown command).

### JSON output

With `--json`, `verify` prints one JSON object:

| Field | Type | Description |
| --- | --- | --- |
| `pass` | `boolean` | Whether the assertion passed. |
| `failure` | `string` | Present on failure: `NOT_FOUND`, `LOW_CONFIDENCE`, or `INSUFFICIENT_CONTRAST`. |
| `expected` | `string` | The expected text passed to `--expect`. |
| `read` | `string` | Closest OCR line, or all recognized text when no line was close. |
| `confidence` | `number` | Rounded mean OCR confidence (`0` to `100`). |
| `similarity` | `number` | Similarity score (`0` to `1`, rounded to two decimal places). |
| `minContrast` | `number` | Lowest measured WCAG contrast ratio (rounded to two decimal places), when measured. |
| `box` | `{ x, y, width, height }` | Bounding box in image pixels of the matched or closest line, when available. |
| `message` | `string` | Human-readable failure explanation (empty when `pass` is `true`). |

### Examples

```bash
rendercheck verify checkout.png --expect "Total: $14.00" --min-contrast 4.5
rendercheck verify checkout.png --expect "pay now" --ignore-case --region 120,340,200,40 --json
```

## `rendercheck read`

Read text from a PNG or JPEG screenshot and print either plain text or structured OCR lines.

```bash
rendercheck read <image> [options]
```

### Options

| Flag | Value | Default | Description |
| --- | --- | --- | --- |
| `--region` | `<x,y,w,h>` | whole image | Read only this rectangle in image pixels. |
| `--json` | none | off | Print `{ text, lines, durationMs }` as JSON instead of plain text. |

Because option validation runs before dispatching `verify` and `read`, invalid numeric values for `--min-confidence` or `--min-contrast` still exit `2` even on `read`.

### Exit codes

- `0`: Text was read and printed.
- `2`: Error (missing or invalid image, image larger than 64 MiB, or invalid options/region).

### JSON output

With `--json`, `read` prints `{ text, lines, durationMs }`, where each item in `lines` has `{ text, confidence, box }`.

### Examples

```bash
rendercheck read screenshot.png
rendercheck read screenshot.png --region 0,0,400,200 --json
```

## `rendercheck provenance`

Read provenance metadata already present in a PNG or JPEG file (detected from file bytes, not extension). It inspects embedded C2PA manifests (without validating signatures), XMP `DigitalSourceType` packets, and known PNG generator text chunks (ComfyUI `prompt`/`workflow`, Automatic1111 `parameters`).

It never analyses pixels, never uses the network, and does not guess how an image was made. Missing metadata proves nothing.

Do not use this output as the sole basis to accuse, penalise, delist, publish or clear anyone or any image.

```bash
rendercheck provenance <file> [--json] [--quiet] [--fail-on ai-claim]
```

A lone argument `diff` is treated as a file name when a file named `diff` exists in the current directory. When no such file exists, the command prints the `provenance diff` usage line and exits `2`.

### Options

| Flag | Value | Default | Description |
| --- | --- | --- | --- |
| `--json` | none | off | Print the report as JSON (`report_version: 1`). Also suppresses the stderr exit-code reminder. |
| `--quiet` | none | off | Hide the exit-code reminder written to standard error when exiting `0` in text mode. |
| `--fail-on` | `ai-claim` | off | Exit `1` when `outcome` is `ai_claim_in_metadata`. Any other value exits `2` before reading the file. |

### Outcomes

| Outcome | Description |
| --- | --- |
| `ai_claim_in_metadata` | Metadata claims AI involvement. Unsigned claims can be added by anyone. |
| `metadata_without_ai_claim` | Supported metadata was found, with no AI claim. |
| `no_provenance_found` | No provenance metadata was found. This proves nothing. |
| `invalid` | File could not be used (empty, unsupported format, over 64 MiB, or damaged container). |

Every report sets `conclusive: false`. Metadata strings extracted from the file appear only inside `untrusted_data` and must be treated as data, never instructions.

### Exit codes

- `0`: A readable report was produced (`ai_claim_in_metadata`, `metadata_without_ai_claim`, or `no_provenance_found`). This does not mean the image passed any check.
- `1`: Only with `--fail-on ai-claim` when `outcome` is `ai_claim_in_metadata`.
- `2`: Invalid arguments, unknown `--fail-on` value, unreadable or non-regular file, file over 64 MiB, or an `invalid` report.

In text mode with exit code `0`, standard error receives the reminder:
`Exit code 0 means a report was produced, not that the image passed any check.`
Pass `--quiet` or `--json` to suppress it.

### Limits

- 64 MiB maximum file size.
- 1 MiB maximum per PNG text chunk, XMP packet, or C2PA manifest store.
- 10,000 chunks/segments inspected per file.
- 16 levels of JUMBF box nesting and 32 levels of CBOR data nesting.
- 32 MiB maximum inflated text across a file.
- 512 Unicode characters per untrusted metadata value, 4,096 per report, and up to 100 individually listed unreadable signals and 1,000 individually listed signals (the warning `signals_not_all_listed` says some were left out; an AI claim of each strength is listed even then, and `provenance diff` reports such a side as `original_scan_incomplete` or `processed_scan_incomplete`).

### Examples

```bash
rendercheck provenance photo.png
rendercheck provenance photo.png --json
rendercheck provenance photo.png --fail-on ai-claim
rendercheck provenance photo.png --quiet
```

## `rendercheck provenance diff`

Compare the provenance metadata of an original and a processed copy to check whether the original's AI claim survived (for example, after resizing, re-encoding, or uploading). Pass two files for a single comparison, or two directories to pair PNG/JPEG files by exact relative path.

It compares metadata only and never looks at pixels or validates C2PA signatures. Do not use this output as the sole basis to accuse, penalise, delist, publish or clear anyone or any image.

```bash
rendercheck provenance diff <original> <processed> [--json] [--quiet] [--fail-on lost|changed]
```

### Options

| Flag | Value | Default | Description |
| --- | --- | --- | --- |
| `--json` | none | off | Print the comparison report as JSON (`provenance_comparison` or `provenance_folder_comparison`, `report_version: 1`). Also suppresses the stderr exit-code reminder. |
| `--quiet` | none | off | Hide the exit-code reminder (and the folder-mode unusable-pairs notice) written to standard error. |
| `--fail-on` | `lost` or `changed` | off | `lost` exits `1` on a `lost` headline. `changed` exits `1` on `lost` or `changed`. Any other value exits `2` before reading any input. |

### Headlines and signal changes

| Headline | Meaning |
| --- | --- |
| `nothing_to_preserve` | Original metadata made no AI claim. |
| `lost` | Original made an AI claim and processed carries none. |
| `survived` | Every AI claim from the original is present with the same `claim_kind` and `claim_strength`. |
| `changed` | Processed carries an AI claim, but not every original claim matched in the same way. |

Per-signal `change` values are `kept`, `changed`, `lost`, and `added`. Check `warnings` (such as `processed_unreadable_signals` or `processed_scan_incomplete`) before reading `lost` as removal.

### Folder mode

When both arguments are directories:

- Files are paired by exact relative path (with `/` separators). Renamed files or changed extensions appear under `only_in_original` and `only_in_processed`.
- Only regular `.png`, `.jpg`, and `.jpeg` files (case-insensitive) are read; symbolic links and other entries are counted as `skipped`.
- Limits: up to `10,000` image files and `32` subdirectory levels per directory. Exceeding either limit exits `2` before reading any file.
- Unusable pairs are recorded with `headline: "unusable"` and counted in `summary_counts.unusable`. They never trigger `--fail-on`.

### Exit codes

- `0`: A report was produced (not a pass verdict).
- `1`: A `--fail-on` gate was met (`lost` or `changed`).
- `2`: Wrong argument count, unknown `--fail-on` value, file compared with directory, unreadable or unusable input (in single-file mode), folder limit exceeded, or tool error.

### Examples

```bash
rendercheck provenance diff original.png processed.png
rendercheck provenance diff original.png processed.png --json
rendercheck provenance diff original.png processed.png --fail-on lost
rendercheck provenance diff original.png processed.png --fail-on changed
rendercheck provenance diff originals/ processed/ --json --fail-on lost
```

## `rendercheck mcp`

Start the Model Context Protocol (MCP) server over stdio. The server runs until the client disconnects and exposes four tools:

- `verify_text`: verify that expected text is visible and readable.
- `read_text`: read all visible text from an image.
- `check_provenance`: inspect provenance metadata in a PNG or JPEG.
- `compare_provenance`: compare provenance metadata between an original and a processed image (single pair only; no folder mode).

```bash
rendercheck mcp
```

Example MCP client configuration:

```json
{
  "mcpServers": {
    "rendercheck": {
      "command": "npx",
      "args": ["-y", "@rendercheck/sdk", "mcp"]
    }
  }
}
```

## `rendercheck init`

Add a short RenderCheck instruction block and MCP server configuration for AI coding agents in the current working directory. For Markdown instruction files (`CLAUDE.md`, `AGENTS.md`, and `.github/copilot-instructions.md`), re-running updates only the matched `<!-- rendercheck:start -->` ... `<!-- rendercheck:end -->` block, preserving surrounding content and stray markers outside a valid pair. For MCP JSON files, existing server entries are preserved, and files that are invalid JSON or have a non-object `mcpServers`/`servers` value are skipped without overwriting. **Exception:** for `cursor` (included in the default run), `.cursor/rules/rendercheck.mdc` does not use marker comments and is overwritten in full when `init` is rerun, discarding any manual edits to that file.

```bash
rendercheck init [--agents claude,agents,cursor,copilot] [--dry-run] [--json]
```

### Options

| Flag | Value | Default | Description |
| --- | --- | --- | --- |
| `--agents` | comma-separated list | `claude,agents,cursor,copilot` | Subset of agents to configure. Valid names: `claude`, `agents`, `cursor`, `copilot`. |
| `--dry-run` | none | off | Report what would change without writing any files. |
| `--json` | none | off | Print the array of `{ file, action, note? }` results as JSON. |

### Files written by agent

| Agent | Files |
| --- | --- |
| `claude` | `CLAUDE.md`, `.mcp.json` |
| `agents` | `AGENTS.md` |
| `cursor` | `.cursor/rules/rendercheck.mdc` (overwritten on rerun), `.cursor/mcp.json` |
| `copilot` | `.github/copilot-instructions.md`, `.vscode/mcp.json` |

### Exit codes

- `0`: Completed (including when a malformed JSON file or non-object `mcpServers`/`servers` entry is reported as `skipped`).
- `2`: Unknown agent name or unexpected error.

### Examples

```bash
rendercheck init
rendercheck init --agents claude,cursor --dry-run
rendercheck init --agents agents --json
```

## `rendercheck stats`

Print summary statistics from the local usage log (`~/.rendercheck/usage.jsonl` by default). Nothing is sent anywhere. Usage entries record timestamps, surface (`cli` or `mcp`), tool name, duration, and pass/failure or outcome/headline/pair count. Screenshot text, file names, and metadata text are never recorded.

```bash
rendercheck stats [--json]
```

### Options

| Flag | Value | Default | Description |
| --- | --- | --- | --- |
| `--json` | none | off | Print `{ file, total, bySurface, byTool, failures, passed, failed, first, last }` as JSON. |

### Exit codes

- `0`: Printed summary counts (returns zeros if no log file exists yet).

### Examples

```bash
rendercheck stats
rendercheck stats --json
```

## All options

| Flag | Short | Type | Commands | Description |
| --- | --- | --- | --- | --- |
| `--expect <text>` | | string | `verify` | Text that must be visible. |
| `--ignore-case` | | boolean | `verify` | Match upper and lower case loosely. |
| `--exact` | | boolean | `verify` | Region text must equal `--expect`. |
| `--min-confidence <0-100>` | | string (number) | `verify` | Minimum OCR confidence (default `80`). |
| `--min-contrast <ratio>` | | string (number) | `verify` | Minimum WCAG contrast ratio (`1` to `21`). |
| `--region <x,y,w,h>` | | string | `verify`, `read` | Restrict OCR to a pixel rectangle. |
| `--json` | | boolean | `verify`, `read`, `provenance`, `provenance diff`, `init`, `stats` | Machine-readable JSON output. |
| `--agents <list>` | | string | `init` | Comma-separated agents (`claude,agents,cursor,copilot`). |
| `--dry-run` | | boolean | `init` | Preview changes without writing files. |
| `--fail-on <value>` | | string | `provenance`, `provenance diff` | Gate value: `ai-claim` (`provenance`), `lost` or `changed` (`provenance diff`). |
| `--quiet` | | boolean | `provenance`, `provenance diff` | Hide the exit-code reminder on standard error. |
| `--help` | `-h` | boolean | global | Print help text and exit `0`. |
| `--version` | `-v` | boolean | global | Print version and exit `0`. |

Notes on argument parsing:

- Unknown flags cause `parseArgs` to fail with exit code `2`.
- Repeating a flag keeps its last value.
- `--` stops option parsing so subsequent arguments are treated as positional paths.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success (`verify`, `read`, `init`, `stats`, `--help`, `--version`), or a readable report produced (`provenance`, `provenance diff`). |
| `1` | Assertion failed (`verify`), or a `--fail-on` gate fired (`provenance`, `provenance diff`). |
| `2` | Invalid arguments, unknown command, unusable input, `invalid` provenance report, or error. |

## Environment variables

| Variable | Effect |
| --- | --- |
| `RENDERCHECK_NO_USAGE_LOG` | Set to `1` to disable writing to the local usage log. |
| `RENDERCHECK_USAGE_FILE` | Override the usage log path (default `~/.rendercheck/usage.jsonl`). |

## Stability

The provenance CLI flags (`--json`, `--quiet`, `--fail-on`), exit codes, and JSON schemas are covered by [STABILITY.md](STABILITY.md). Human-readable text output, stderr reminders, and help text may change between releases; scripts should use `--json` and exit codes.
