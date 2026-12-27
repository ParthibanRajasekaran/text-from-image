# Proposal

## Why

The provenance reader, the diff and the MCP tools all print JSON that other programs are meant to read. Today the only description of that JSON is prose in the README and on the `/provenance` page. A team that wires the tool into CI or an agent cannot validate a report, cannot generate types from it, and cannot tell which changes the maintainer will treat as breaking. That gap is the main reason the tool looks like a side project and not something to depend on. A published JSON Schema for each report, a stability policy, and tests that tie both to the code close the gap without adding any feature.

## What Changes

- Publish three JSON Schemas (draft 2020-12), one per report shape: the provenance report, the single-pair comparison, and the folder comparison. They live in `packages/rendercheck/schemas/`, ship in the npm package, are reachable through the package `exports` map, and are also served from `https://getrendercheck.com/schemas/`.
- Add conformance tests: real output of the CLI (`--json`) and the library, for every outcome, every diff headline and the folder report, validates against the schema. A drift test fails when the code emits a key the schema does not declare, or the schema requires a key no output has.
- Write `packages/rendercheck/STABILITY.md`: what is stable (JSON field names and enum values, exit codes, CLI flags, MCP tool names and input fields, library exports), what is not (text output, wording of `summary`, `notice` and `prohibited_uses`), how `report_version` and the package version relate, and how a removal is announced.
- Add the schemas and the policy to the npm tarball check, link them from the package README, `llms.txt` and the CHANGELOG, and keep the site copy of each schema byte-equal to the package copy by a test.
- Schemas record the honest invariants: `conclusive` is the constant `false`, `outcome` has exactly four values, and no property named like a score or an `is_ai` flag exists.
- Out of scope: a link or new section on the `/provenance` page (the site design review is changing that page and will add the link), `CLI.md` and `MCP.md`, generated TypeScript types, an OpenAPI document, any change to what the tools print, and a new release (this ships in the next one).

## Capabilities

### New Capabilities

- `provenance-report-schemas`: the published schemas, the conformance and drift tests, and the stability policy.

### Modified Capabilities

None. No behaviour of the CLI, the MCP server or the library changes.

## Impact

- New: `packages/rendercheck/schemas/*.json`, `packages/rendercheck/STABILITY.md`, `public/schemas/*.json` on the site, tests under `packages/rendercheck/__tests__/provenance/`, one dev dependency (`ajv`, MIT) in `packages/rendercheck` only. No runtime dependency is added.
- Edited: `packages/rendercheck/package.json` (`exports`, `files`), the tarball check in the release workflow, `packages/rendercheck/README.md`, `public/llms.txt`, `CHANGELOG.md`.
- No change to any output of the tools. If a conformance test finds that a real report does not match what the docs say, that is reported and decided separately, not fixed silently.
