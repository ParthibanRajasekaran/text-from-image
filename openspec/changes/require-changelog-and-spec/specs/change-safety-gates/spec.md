## ADDED Requirements

### Requirement: SDK source changes carry a changelog entry and a spec change
The system SHALL fail a pull request that changes a non-test file under `packages/rendercheck/src/` without changing `packages/rendercheck/CHANGELOG.md`, and SHALL fail it unless it also adds or changes a file under `openspec/changes/` or `openspec/specs/`, unless a maintainer has approved the rule `no-changelog` or `no-spec-change` for the change.

#### Scenario: Source changed without changelog
- **WHEN** a pull request changes `packages/rendercheck/src/core/text.ts` and not the changelog
- **THEN** the check reports rule `no-changelog` and fails

#### Scenario: Source changed without spec
- **WHEN** a pull request changes a source file and the changelog but no file under `openspec/`
- **THEN** the check reports rule `no-spec-change` and fails

#### Scenario: Complete change passes
- **WHEN** a pull request changes a source file, the changelog and an OpenSpec change
- **THEN** neither rule is reported

#### Scenario: Tests and other paths are exempt
- **WHEN** a pull request changes only a test file under `packages/rendercheck/__tests__/`, a site page or a release note
- **THEN** neither rule is reported
