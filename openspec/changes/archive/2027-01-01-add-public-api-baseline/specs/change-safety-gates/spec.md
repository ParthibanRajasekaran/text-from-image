## ADDED Requirements

### Requirement: The public surface is pinned by a baseline
The system SHALL keep `packages/rendercheck/api.baseline.json`, listing the exports map, bins, exported names with interface members and function parameter names, CLI commands and options, MCP tools and input properties, and JSON Schema properties, types and required lists, and SHALL fail the package tests when the computed surface differs from it in either direction.

#### Scenario: Export removed
- **WHEN** an exported name is removed from an entry point and the baseline is unchanged
- **THEN** the comparison reports it as removed or changed and the test fails

#### Scenario: Export added without baseline
- **WHEN** an export is added and the baseline does not list it
- **THEN** the comparison reports it as added, not in baseline and the test fails

#### Scenario: Schema field dropped
- **WHEN** a property is removed from a JSON Schema or becomes required
- **THEN** the comparison names the changed schema line and the test fails

#### Scenario: Baseline matches
- **WHEN** the source and the baseline agree
- **THEN** the comparison reports no difference

### Requirement: The baseline cannot shrink silently
The system SHALL fail a pull request whose diff removes or changes a line of `api.baseline.json`, unless a maintainer has approved the rule `api-baseline-shrunk`, and SHALL treat the baseline as a protected path.

#### Scenario: Baseline line removed
- **WHEN** a diff removes a line from `api.baseline.json` that it does not add back
- **THEN** the check reports rule `api-baseline-shrunk` and fails

#### Scenario: Baseline line added
- **WHEN** a diff only adds lines to `api.baseline.json`, including moving a trailing comma
- **THEN** the check reports nothing for that rule
