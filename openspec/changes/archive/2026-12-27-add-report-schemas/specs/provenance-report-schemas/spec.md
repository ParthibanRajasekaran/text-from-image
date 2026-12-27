# provenance-report-schemas Specification

## Purpose

Defines the published JSON Schemas for the three provenance report shapes, the tests that tie them to real output, and the stability policy that tells integrators what they can depend on.

## ADDED Requirements

### Requirement: Schemas are published with the package
The package SHALL include one JSON Schema (draft 2020-12) for each report shape: the provenance report, the single-pair comparison and the folder comparison. Each file SHALL be listed in `files` of `package.json`, reachable through the `exports` map, and shipped in the npm tarball. Each SHALL have a `$schema`, an `$id` under `https://getrendercheck.com/schemas/`, a `title`, and a `report_version` constant equal to the version the code emits.

#### Scenario: Schema files ship
- **WHEN** the tarball file list is read
- **THEN** it contains the three schema files and `STABILITY.md`

#### Scenario: Schema identifiers
- **WHEN** each schema is parsed
- **THEN** it declares draft 2020-12, an `$id` on `getrendercheck.com`, and a `report_version` constant equal to the exported version constant

#### Scenario: Schemas are reachable by import path
- **WHEN** the `exports` map is read
- **THEN** each schema file can be resolved through a documented subpath

### Requirement: Real output validates
The output of the tools SHALL validate against the matching schema. The tests SHALL cover every outcome of the provenance report, every headline of the comparison, and the folder report, through the library, the CLI `--json` output and the MCP tool handlers.

#### Scenario: Every outcome validates
- **WHEN** a report is produced for a fixture of each of the four outcomes
- **THEN** it validates against the provenance report schema

#### Scenario: Every headline validates
- **WHEN** a comparison is produced for a fixture of each of the four headlines
- **THEN** it validates against the comparison schema

#### Scenario: Folder report validates
- **WHEN** a folder comparison is produced for a folder with a pair, an unusable pair, an unmatched file and a skipped file
- **THEN** it validates against the folder comparison schema

#### Scenario: CLI and MCP output validate
- **WHEN** the CLI is run with `--json` and the MCP tool handlers are called on the same fixtures
- **THEN** every parsed result validates against the matching schema

#### Scenario: Wrong output fails
- **WHEN** a valid report is changed so that `conclusive` is true, an outcome is outside the four values, or a required key is removed
- **THEN** validation fails

### Requirement: Schemas state the honest invariants
Each schema SHALL declare `conclusive` as the constant `false`, SHALL list exactly the four outcomes and the four headlines, and SHALL NOT declare a property whose name suggests a score, a confidence or an `is_ai` flag.

#### Scenario: Conclusive is false in the schema
- **WHEN** the `conclusive` property of each schema is read
- **THEN** it is the constant `false`

#### Scenario: Outcome and headline values are closed
- **WHEN** the enums of `outcome` and `headline` are read
- **THEN** they list exactly the values the code defines

#### Scenario: No score property
- **WHEN** every property name in the three schemas is listed
- **THEN** none matches score, confidence, probability, likelihood or `is_ai`

### Requirement: Schema and code cannot drift
A test SHALL fail when the code emits a key the schema does not declare, or when a key declared as required is missing from an output. The enum values in the schemas SHALL equal the values exported by the code.

#### Scenario: Emitted keys are declared
- **WHEN** the keys of every fixture report are compared with the declared properties
- **THEN** every emitted key is declared

#### Scenario: Required keys are always present
- **WHEN** each fixture report is checked against the list of required keys
- **THEN** none is missing

#### Scenario: Enums equal the code
- **WHEN** the enum values in the schemas are compared with the exported outcome, headline, signal type, claim strength and claim kind values
- **THEN** the sets are equal

### Requirement: Additive changes do not break validation
The schemas SHALL allow properties they do not declare, so that adding an optional field in a later release does not make an older schema reject a newer report.

#### Scenario: Unknown field passes
- **WHEN** an unknown top-level property is added to a valid report
- **THEN** it still validates

### Requirement: Versions are kept
The schema file name SHALL include the report version. When `report_version` changes, the schema of the earlier version SHALL remain in the package, and a test SHALL fail if the code constant has no matching schema file.

#### Scenario: Version has a schema file
- **WHEN** the code version constant is read
- **THEN** a schema file named for that version exists

### Requirement: Stability policy
The package SHALL ship `STABILITY.md`, linked from the package README. It SHALL list the stable surfaces (JSON field names and enum values, exit codes, CLI flags, MCP tool names and input fields, library exports), the surfaces that are not promised (text output and the wording of `summary`, `notice` and `prohibited_uses`), the relation between `report_version` and the package version, the rule for announcing a removal, and the 0.x caveat.

#### Scenario: Policy ships and is linked
- **WHEN** the tarball file list and the README are read
- **THEN** `STABILITY.md` is in the tarball and the README links to it

#### Scenario: Policy covers the stable surfaces
- **WHEN** the policy text is read
- **THEN** it names each stable surface and each surface that is not promised

#### Scenario: Policy states how a removal is announced
- **WHEN** the policy text is read
- **THEN** it states that a breaking change is listed in the CHANGELOG under a Breaking heading and, when the JSON shape breaks, changes `report_version`

#### Scenario: Policy makes no unbacked claim
- **WHEN** the policy and the schema titles are scanned
- **THEN** they contain no em dash and none of the banned claim words used by the site copy check

### Requirement: Site copy equals package copy
The site SHALL serve each schema at the path of its `$id`, and the served file SHALL be byte-equal to the package file. `public/llms.txt` SHALL name the schema location.

#### Scenario: Site copy equals package copy
- **WHEN** the files under `public/schemas/` are compared with the package schema files
- **THEN** each pair is byte-equal and each `$id` resolves to its own path

#### Scenario: llms.txt names the schemas
- **WHEN** `public/llms.txt` is read
- **THEN** it names the schema location and `STABILITY.md`
