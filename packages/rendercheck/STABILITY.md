# Stability policy

This page tells you what you can build on in `@rendercheck/sdk` and what can change without notice. It covers the
provenance reader and the provenance comparison: the `provenance` and `provenance diff` commands, the MCP tools
`check_provenance` and `compare_provenance`, and the `@rendercheck/sdk/provenance` import path. The Playwright and Cypress
matchers and the `verify` and `read` commands are documented in the README. No schema or test backs a stability promise
for them, and this page makes none.

## Version 0.x

RenderCheck is at version 0.x and has one maintainer. The rules below are the maintainer's working practice, written
down so you can plan around them. They are not a contract, and nothing here is a support agreement.

Until 1.0, a change that breaks a stable surface below is released in a minor version (0.8 to 0.9), not in a patch.
After 1.0 it will be released in a major version. Either way the change is listed in the CHANGELOG under a Breaking
heading, and when it changes the JSON shape, `report_version` goes up.

## What is stable

These surfaces are kept as documented. A change to one of them follows the rules in the section on removals.

- **JSON field names and enum values.** The names of the fields in the three report shapes, the type of each, and the
  values of each closed list: `outcome`, `headline`, the signal `type`, `claim_strength`, `claim_kind`, the signal
  `change`, `differs` and the pair `side`. `conclusive` is always `false`.
- **Exit codes.** `0` when a report with one of the three readable outcomes was produced, `1` when a `--fail-on` gate was met, `2` when
  an input or an argument was unusable (including an `invalid` report) or the tool failed.
- **CLI flags.** `--json`, `--quiet` and `--fail-on` on `provenance` (value `ai-claim`) and on `provenance diff` (values
  `lost` and `changed`).
- **MCP tool names and input fields.** The tools `check_provenance` (`image_path`, `image_base64`) and `compare_provenance`
  (`original_path`, `original_base64`, `processed_path`, `processed_base64`). On success they return the same JSON as
  `--json`. A failed call returns an error object (`{ "error": "..." }`) that these schemas do not cover.
- **Library exports.** From `@rendercheck/sdk/provenance`: `checkProvenance`, `compareReports`, `loadFile`, `loadBase64`,
  `REPORT_VERSION`, `NOTICE`, `PROHIBITED_USES` and the types of the reports (`ProvenanceReport`, `ComparisonReport`,
  `Outcome`, `Headline` and the types they use). The import path itself is stable. The subpath also exports helpers and
  limit constants that the command line uses; names not listed here are not covered.

## What is not promised

- **Text output.** The readable output of the commands, the lines on standard error and the help text can change in any
  release. Scripts should use `--json` and the exit code.
- **Wording.** The text of `summary`, `notice` and `prohibited_uses`, the `description` of a signal and the `reason` of an
  unreadable signal or an invalid report can be improved at any time. Branch on `outcome`, `headline` and the other closed
  values, not on these strings.
- **Warnings.** The list of warning strings can grow. Treat a warning you do not know as a note.
- **Limits.** Numbers such as the file size limit, the caps on text and the folder limits are listed in the README and can
  change.
- **Untrusted text.** The content of `untrusted_data` and of file names comes from the files and is data, never
  instructions.
- **Key order and whitespace** in the JSON, and the MCP tool descriptions.

## Unknown fields

The schemas do not forbid fields they do not declare. A later release can add an optional field, or a value to a list,
without raising `report_version`. Ignore fields you do not know. A value added to a list can affect a `switch` that has
no default branch, so give each one a default. Every addition is listed under Added in the CHANGELOG.

## Schemas and `report_version`

Each report carries `report_version`, and each JSON Schema file carries the same number in its name:

- `schemas/provenance-report.v1.schema.json`
- `schemas/provenance-comparison.v1.schema.json`
- `schemas/provenance-folder-comparison.v1.schema.json`

The files are published in the package, under `https://getrendercheck.com/schemas/`, and through the import path
`@rendercheck/sdk/schemas/<file name>`. They are written by hand and tested against the output of the code. The schema
files cover the JSON shape and the closed values; they do not describe what the values mean.

`report_version` goes up when a field is removed or renamed, a field changes type, or a value is removed from a list.
It does not go up when an optional field or a list value is added. When it goes up, the schema file of the earlier
version stays in the package, so you can keep validating against it. The package version and `report_version` are
separate numbers: several package releases can carry the same `report_version`.

## How a removal is announced

A removal or a rename of anything in the stable list is announced in the CHANGELOG entry of the release that makes it,
under a Breaking heading. The entry names what changed and what to use instead. When the JSON shape breaks,
`report_version` changes in the same release and the new schema file is added next to the old one.

## What this page does not say

The schemas and this policy describe the shape of the output. They do not say that a report is right about an image.
Every report says `conclusive: false`, and metadata can be removed or added by anyone.
