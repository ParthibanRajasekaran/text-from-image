## ADDED Requirements

### Requirement: Pull requests declare their scope
The system SHALL fail a pull request whose description has no What and why text of at least 20 characters, or no ticked scope, or whose ticked scopes do not include every scope implied by the changed files (SDK behaviour, provenance reader, site or playground, docs or OpenSpec, CI scripts or settings, release or dependencies; test files imply none), unless the author is a dependency bot or a maintainer has approved the rule `pr-description` or `pr-scope` for the change.

#### Scenario: Empty description
- **WHEN** the description has only the template's comments
- **THEN** the check reports rule `pr-description` and fails

#### Scenario: No scope ticked
- **WHEN** the description has text but no ticked scope
- **THEN** the check reports rule `pr-scope` and fails

#### Scenario: Scope misses the files
- **WHEN** a pull request changes SDK source and ticks only the docs scope
- **THEN** the check reports rule `pr-scope` naming the missing scope

#### Scenario: Extra scope is allowed
- **WHEN** a pull request changes only docs and ticks docs and CI
- **THEN** the check reports nothing

#### Scenario: Tests imply no scope
- **WHEN** a pull request changes a test file and a site page and ticks only the site scope
- **THEN** the check reports nothing

#### Scenario: Dependency bot is exempt
- **WHEN** the author is `dependabot[bot]` and the description is the bot's own text
- **THEN** the check reports nothing

### Requirement: The reviewer sees the scope
The system SHALL write the declared scopes and the scopes implied by the changed files to the job summary of the check.

#### Scenario: Summary written
- **WHEN** the check runs on a pull request
- **THEN** the summary lists the declared and the implied scopes
