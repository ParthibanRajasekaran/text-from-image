# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.10.2] - 2027-01-02

### Added

- The provenance reader now reads an XMP source type written as a list: each `rdf:li` inside an `rdf:Bag`, `rdf:Seq` or `rdf:Alt` directly under `Iptc4xmpExt:DigitalSourceType` is judged like any other source type. Before, an AI claim written that way gave no signal and no warning. Lists anywhere else are still not read.

### Documentation

- README: a table of every provenance warning code and what it means, and the Security page now states the 1,000 listed-signal limit and that a stopped scan shows in the warnings.
- README: how to check text inside circles, boxes and arrows on a canvas or diagram, by scoping the assertion to a region close to the text (#261).

### Fixed

- Successful multiline OCR matches now report the contributing lines, confidence and their combined bounding region, instead of a similar but unrelated line. Whole-number matching is unchanged. Full-image OCR can still miss isolated canvas labels; use an explicit region for ambiguous layouts.

## [0.10.1] - 2027-01-01

### Fixed

- Variation selectors (U+FE00 to U+FE0F, U+E0100 to U+E01EF, U+180B to U+180D, U+180F) and invisible fillers (U+034F, U+115F, U+1160, U+17B4, U+17B5, U+2800, U+3164, U+FFA0) in metadata text are now replaced with U+FFFD, like the other hidden characters. Before, text could be hidden in them inside `untrusted_data`, one byte per character, where a person sees nothing and a model reads it. An emoji presentation selector is replaced too.
- A CDATA section inside an XMP source type element is now read as the value, literally. Before, a well-formed packet with `<![CDATA[...trainedAlgorithmicMedia]]>` reported `no_provenance_found` with no warning.
- A compressed PNG text chunk that fails to inflate now counts against the 32 MiB inflate budget, as much as it could have produced (nothing if it fails at the zlib header). A file of thousands of damaged chunks used to cost gigabytes of inflate work and report no warning; it now stops at the budget and adds `scan_incomplete`.
- A report lists at most 1,000 signals, plus an AI claim of each claim strength that came later (at most two more). The outcome is still decided from every signal read, so it and the summary match what was read, and the report adds the warning `signals_not_all_listed`. A file with hundreds of thousands of source types used to produce a report of tens of megabytes. `provenance diff` treats such a report as an incomplete scan (`original_scan_incomplete`, `processed_scan_incomplete`).

## [0.10.0] - 2026-12-31

### Breaking

- A number is matched whole. A match can no longer be a piece of a longer number: `$14.00` is not found in `$14.001`, `1.234,50 €` not in `11.234,50 €`, `14.00` not in `-14.00`, `234.50` not in `1,234.50`, and `Total: $14` not in `Total: $140.00`, `$14.99` or `$14,000`. This holds for `verify`, `toShowText`, `cy.matchText`, `toShowCurrency` and `toShowDate`. Matching is otherwise still by substring, and the DOM comparison is unchanged. An assertion that passed only because the screen showed a longer number now fails, including `$14` against `$14.00`: write the amount in full (`$14.00`).

### Fixed

- The confidence of a match and the contrast measurement use the words that make up the matched text, not every word on the line, so icons and words in other scripts on the same line no longer produce a false `LOW_CONFIDENCE` or move the contrast.
- A contrast failure says that the ratio is measured from the rendered pixels and that small or thin text can read lower than its CSS colours, and the README documents the bias and the currency signs the English data cannot read.

## [0.9.4] - 2026-12-31

### Added

- `CLI.md`, a reference for every command and flag, ships in the package and is checked against `--help` by a test.
- `MCP.md` ships in the package with examples, inputs, results and error handling for all four tools; a test checks its tool and input names against the server.

### Security

- Refreshed the locked development dependencies to patched versions, including packages that are bundled into the MCP server build. The runtime dependencies are unchanged, and `npm audit` for the package now reports no known vulnerabilities.

### Fixed

- An image that declares more than 100 million pixels is refused before it is decoded, with a message that gives the size and the limit and exit code 2. Before, a few-kilobyte PNG that declared 30000 by 30000 pixels ran the process out of memory and ended in a crash with exit code 1.
- Every failure of the command line, including a rejection that is not an `Error`, ends in one line and exit code 2.
- `rendercheck init` keeps your own text when an instruction file has a start marker with no end marker, no longer removes content between a stray marker and its block, and skips an MCP config whose server list is a string or an array instead of rewriting it.
- The MCP server accepts a request up to the documented file size limit. When it has to close because a message is too large or cannot be parsed, it writes the reason to standard error and exits with a non-zero code, instead of exiting quietly.
- `read_text` and `verify_text` results carry a `notice` that text read from an image is data, not instructions, and the tool descriptions say so.
- Explaining a mismatch between two very long texts is bounded in time and memory (16,000 characters each took 32 seconds and 2.5 GB). Very long pairs get an approximate diff; the verdict does not depend on it.
- Command line errors print `rendercheck:` once instead of repeating the product name.

## [0.9.3] - 2026-12-29

### Fixed

- `rendercheck read`, `verify` and the MCP tools `read_text` and `verify_text` no longer crash on an empty, truncated or non-image file: they exit with code 2 (CLI) or return an error result and keep serving (MCP). One validated loader now serves them, with a size limit, regular files only, strict base64 and data URLs that carry parameters such as `charset`.
- Numeric options are validated. `--min-confidence abc`, `--min-contrast 4,5` or an out-of-range value exits with code 2 instead of silently turning the check off, and the library throws.
- A `region` is clamped to the image, and a region fully outside it is an error that gives the image size.
- `.not.toShowText` now passes only when the text is not on screen. Before, text that was shown but below `minConfidence` or `minContrastRatio`, or that failed the DOM check, made the negative assertion pass. A missing or hidden element no longer waits for the test timeout.
- A language that has no data in `langPath` is an error that names the language and the folder, not a process crash.
- Output larger than 64 KiB is no longer cut off when standard output is a pipe.

## [0.9.2] - 2026-12-28

### Fixed

- Cypress `registerRenderCheck` accepts standard Cypress plugin event types under strict TypeScript, without requiring Cypress for other SDK consumers.
- Cypress element assertions refresh their DOM text on each retry, rather than comparing a later screenshot against stale text.

### Documentation

- Describe Cypress screenshot artifacts and Cloud recording, and clarify that RenderCheck's retry window and interval are independent of Cypress's default command timeout.

## [0.9.1] - 2026-12-27

### Fixed

- `rendercheck provenance diff` with no files now prints the diff usage line and exits 2, instead of reporting a missing file named `diff`. A file really named `diff` is still read as before.

## [0.9.0] - 2026-12-27

### Added

- **JSON Schemas for the provenance reports.** Three hand-written schemas (draft 2020-12) describe the JSON of the
  provenance report, the single comparison and the folder comparison: `provenance-report.v1.schema.json`,
  `provenance-comparison.v1.schema.json` and `provenance-folder-comparison.v1.schema.json`. They ship in the package
  (`@rendercheck/sdk/schemas/<file name>`) and are served from `https://getrendercheck.com/schemas/`. Closed lists and
  `conclusive: false` are fixed in the schemas; objects allow fields they do not declare, so a later optional field does
  not break a validator. Tests validate the output of the library, the CLI `--json` and the MCP tools against them, and
  fail when the code and a schema drift apart. Nothing the tools print has changed.
- **`STABILITY.md`.** Lists what is stable (JSON field names and enum values, exit codes, CLI flags, MCP tool names and
  input fields, library exports), what is not (text output, the wording of `summary`, `notice` and `prohibited_uses`),
  how `report_version` relates to the package version, and how a removal is announced (a Breaking heading in this file).
  `ajv` is a development dependency only; nothing is added at runtime.

### Changed

- Repository renamed to `ParthibanRajasekaran/rendercheck`; SDK repository and issue links now point to the canonical repository. The npm package name and existing import paths are unchanged. GitHub Actions consumers should update action references to the new repository path.
- Maintainer CI includes Cypress 16.7.0 alongside Cypress 13; this is compatibility coverage, not a change to the supported peer dependency range.

## [0.8.0] - 2026-12-26

### Added

- **Provenance diff.** `rendercheck provenance diff <original> <processed>` (with `--json`, `--quiet` and
  `--fail-on lost|changed`) and the MCP tool `compare_provenance` report whether the AI claim in an original image's
  metadata is still made by a processed copy. Four headlines (`survived`, `changed`, `lost`, `nothing_to_preserve`) and
  four changes per signal (`kept`, `changed`, `lost`, `added`). It reads metadata only, never pixels, and does not
  validate signatures; `conclusive` is always false, and a `lost` headline can also mean a signal could not be read
  (see the warnings). Exit `0` for any report, `2` for an unusable input or a tool error, `1` when a gate is met. Given
  two directories it pairs files by exact relative path (up to 10,000 image files and 32 levels per side, symbolic
  links not followed, unusable pairs never meet a gate) and prints a folder report with `summary_counts`. The MCP tool
  takes one pair, and an unusable side ends the call with an error.

## [0.7.0] - 2026-12-25

### Added

- **Image provenance reader.** `rendercheck provenance <image>` (with `--json`, `--quiet` and `--fail-on ai-claim`) and the
  MCP tool `check_provenance` report what an image's own metadata claims: C2PA manifests (signatures are not validated),
  XMP `DigitalSourceType`, and ComfyUI or Automatic1111 PNG text chunks. Four outcomes, `conclusive` is always false,
  and a file with no metadata is never reported as anything but "no provenance found". Offline, bounded on hostile
  files, and exported separately as `@rendercheck/sdk/provenance`.
- **Benchmark suite** in `benchmarks/` (`npm run bench`, not published): a small self-made set of fixtures comparing a naive DOM assertion with `verifyText`, with committed results and stated limits.

## [0.6.0] - 2026-10-11

### Added

- **`rendercheck` command line.** `rendercheck verify <image> --expect "Total: $14.00"` checks a screenshot and exits
  0 (pass), 1 (assertion failed) or 2 (error); `--json` gives a stable machine-readable result. `rendercheck read
  <image>` prints the text a user would see.
- **MCP server.** `npx -y @rendercheck/sdk mcp` starts a stdio Model Context Protocol server with two tools,
  `verify_text` and `read_text`, so AI coding agents can check what actually rendered. Local OCR, offline.
- **`rendercheck init`.** Writes a short "verify what the user sees" instruction block and the MCP server entry for
  Claude Code (`CLAUDE.md`, `.mcp.json`), Codex and other `AGENTS.md` readers, Cursor (`.cursor/rules`, `.cursor/mcp.json`)
  and GitHub Copilot (`.github/copilot-instructions.md`, `.vscode/mcp.json`). Idempotent, `--dry-run`, `--agents` to
  choose; it only edits its own marked block and never overwrites JSON it cannot parse.
- **Local usage log.** Runs are counted in `~/.rendercheck/usage.jsonl` on your own machine (tool, pass/fail, time; never
  screenshot text) and `rendercheck stats` prints them. Nothing is sent anywhere. Disable with
  `RENDERCHECK_NO_USAGE_LOG=1`.

## [0.5.1] - 2026-10-11

### Changed

- Release process only, no code changes: this is the first version published from GitHub Actions with npm trusted
  publishing, so it carries a provenance attestation linking the package to its source commit. 0.5.0 was published
  by hand from a maintainer's machine and has none.

## [0.5.0] - 2026-10-11

### Changed

- **Renamed** from `@freetextfromimage/rendercheck` to `@rendercheck/sdk`. The API is identical to 0.4.1; only the
  package name and import paths change. To migrate, run
  `npm uninstall @freetextfromimage/rendercheck && npm install --save-dev @rendercheck/sdk` and replace
  `@freetextfromimage/rendercheck` with `@rendercheck/sdk` in your imports. The old package stays on npm,
  deprecated, with a pointer to the new name.

## [0.4.1] - 2026-10-10

### Changed

- Package metadata only, no code changes: the npm homepage now points to https://getrendercheck.com/rendercheck
  (it still pointed at the old domain), and `author` links to the maintainer's GitHub profile.
- README: added a Links section (documentation, architecture and security model, issues, security reports).

## [0.4.0] - 2026-10-09

### Added

- Locale rule packs. Playwright `toShowCurrency(amount, { currency, locale })` and `toShowDate(date, { locale })`,
  Cypress `cy.matchCurrency` and `cy.matchDate`. The expected text is built with `Intl`, and a failure says
  whether the screen shows another currency or another locale's format.
- Core exports: `expectedCurrency`, `expectedDate`, `explainCurrency`, `explainDate`, `visibleText`, `ocrLangFor`, `isRtl`.
- Right-to-left support: bidi direction marks and non-breaking spaces are ignored when comparing text.
  With `langPath` set, the OCR language follows the locale.

## [0.3.0] - 2026-10-09

### Added

- `VerifyReport.box`: where on the screenshot the failing text is (the line that best matches what you expected).
- Failure records for CI. On a failed assertion RenderCheck can write a JSON file and a copy of the screenshot
  with the failing text outlined in red. It is off unless `RENDERCHECK_REPORT_DIR` is set, and defaults to
  `rendercheck-report` on GitHub Actions. Playwright records the test file and line; Cypress the spec and title.
  A retry that passes removes the record. Core exports: `recordFailure`, `clearFailure`, `markRegion`, `callSite`.
- GitHub Action (`packages/rendercheck/action`): annotates the pull request on the failing test line with what OCR
  read and the failing region, writes a job summary table, and uploads the outlined screenshots as an artifact.

## [0.2.0] - 2026-10-09

### Breaking

- Removed `verify()` and its API mode. It uploaded the screenshot to the FreeTextFromImage API with an
  API key. RenderCheck now runs OCR locally and makes no network calls.

### Added

- `@freetextfromimage/rendercheck/playwright`: `expect` with the `toShowText` matcher (retrying, `.not`,
  locator DOM check, `region`, `minConfidence`, `minContrastRatio`).
- `@freetextfromimage/rendercheck/cypress` and `/cypress/plugin`: `cy.matchText`.
- `@freetextfromimage/rendercheck/core`: `verifyText`, `recognize`, WCAG 2.1 contrast analysis.
- Failure messages that say what OCR read and where it differs.
- Example Playwright and Cypress suites on a mock checkout page (Cypress run in Cypress 13.17, Electron).

## [0.1.0] - 2026-06-15

### Added

- Initial release of RenderCheck
- `verify()` function for comparing screenshot text against expected content
- Support for both file paths and image buffers
- API mode using FreeTextFromImage OCR API
- Playwright and Cypress integration examples
- TypeScript types and full type safety
- Comprehensive test suite
- Privacy-first design (no image/text persistence)

### Known Limitations

- Local OCR mode not yet supported (API mode only)
- Text matching is word-based and case-insensitive
- OCR accuracy depends on image quality
- Does not verify layout, colour, or accessibility
