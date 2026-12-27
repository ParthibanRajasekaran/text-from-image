# Tasks

Paths are under `packages/rendercheck` unless stated. In every group, write the failing test for each named scenario before the implementation. Scenarios belong to the capability `provenance-report-schemas`. Test titles are `"provenance-report-schemas: <Scenario name>"`.

## 1. Test harness

- [x] 1.1 Add `ajv` as a dev dependency (MIT) and a helper that loads a schema and validates a value, plus fixture builders reused from the existing provenance tests. Verify: `npm ls ajv` shows it under devDependencies only, and the helper test accepts a trivial valid value and rejects an invalid one.
- [x] 1.2 Add the traceability test for this change (strict) using the existing helper. Verify: it fails listing every scenario before the work and passes after group 6.

## 2. Provenance report schema

- [x] 2.1 Write `schemas/provenance-report.v1.schema.json`. Scenarios: Every outcome validates, Wrong output fails, Conclusive is false in the schema, Outcome and headline values are closed. Verify: fixtures for the four outcomes validate; three deliberate corruptions fail.
- [x] 2.2 Drift guards for this schema. Scenarios: Emitted keys are declared, Required keys are always present, Enums equal the code, Unknown field passes. Verify: removing a declared key from the schema or adding an undeclared key in code makes a test fail (mutation recorded).

## 3. Comparison and folder schemas

- [x] 3.1 Write `schemas/provenance-comparison.v1.schema.json`. Scenario: Every headline validates. Verify: fixtures for the four headlines validate, including warnings and every signal change kind.
- [x] 3.2 Write `schemas/provenance-folder-comparison.v1.schema.json`. Scenario: Folder report validates. Verify: a folder with a compared pair, an unusable pair, an unmatched file in each side and a skipped file validates.
- [x] 3.3 Drift guards and invariants for both. Scenarios: Emitted keys are declared (both), No score property, Schema identifiers. Verify: the property-name scan fails on a planted `confidence` property.

## 4. Surfaces

- [x] 4.1 Validate CLI `--json` output and the MCP tool handler results. Scenario: CLI and MCP output validate. Verify: both parsed outputs of each fixture validate; if any real output fails, stop and report it before changing anything.
- [x] 4.2 Publish with the package: `package.json` `files` and `exports`, the release workflow tarball check, version file naming. Scenarios: Schema files ship, Schemas are reachable by import path, Version has a schema file. Verify: `npm pack --dry-run` lists the files, and a clean install can import each subpath.

## 5. Stability policy and site copy

- [x] 5.1 Write `STABILITY.md` and link it from the package README. Scenarios: Policy ships and is linked, Policy covers the stable surfaces, Policy states how a removal is announced, Policy makes no unbacked claim. Verify: tests read the file and the README; the copy scan fails on a planted em dash.
- [x] 5.2 Add `public/schemas/*.json` (byte copies), name them in `public/llms.txt`, and add the CHANGELOG entry. Scenarios: Site copy equals package copy, llms.txt names the schemas. Verify: the equality test fails when one byte differs; `npm run check:copy` passes at the root.

## 6. Final checks

- [x] 6.1 Run the full check set. Verify: root tests, package tests, `npm run check:copy`, `npm run build`, `openspec validate add-report-schemas --strict`, and CI jobs `build-and-test`, `e2e` and `rendercheck-sdk` pass.
- [ ] 6.2 Independent review by a read-only evaluator. Verify: it validates real output from the built CLI against the published files, tries to break each schema, reads the policy against the code, and lists anything the policy promises that the code does not keep.
- [ ] 6.3 Merge, then archive with `openspec archive add-report-schemas`. Verify: the main spec exists and the traceability tests still pass.
