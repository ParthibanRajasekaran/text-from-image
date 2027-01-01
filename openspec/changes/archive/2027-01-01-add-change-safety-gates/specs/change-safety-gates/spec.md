## ADDED Requirements

### Requirement: Weakening the safety net fails the build
The system SHALL fail a pull request whose diff adds a skipped, focused or todo test, removes more tests than it adds, lowers or removes a traceability floor, or adds an `eslint-disable` comment without a reason after `--`, unless a maintainer has approved that rule for the change.

#### Scenario: Skipped test added
- **WHEN** a diff adds a line containing `it.skip(` or `describe.only(` to a test file
- **THEN** the check reports rule `no-skipped-tests` and fails

#### Scenario: Tests removed
- **WHEN** a diff removes more test definitions than it adds across test files
- **THEN** the check reports rule `no-removed-tests` and fails

#### Scenario: Floor lowered
- **WHEN** a diff lowers a `toBeGreaterThanOrEqual` count in a traceability spec, or removes it
- **THEN** the check reports rule `no-lower-floor` and fails

#### Scenario: Bare lint suppression
- **WHEN** a diff adds `eslint-disable-next-line` with no reason after `--`
- **THEN** the check reports rule `no-bare-lint-suppression` and fails

#### Scenario: Harmless change passes
- **WHEN** a diff adds tests, raises a floor, renames a test in place and adds an `eslint-disable-next-line` with a reason
- **THEN** the check reports nothing and passes

### Requirement: A maintainer approves exceptions per rule
The system SHALL let a maintainer approve one rule for one pull request by a label named `allow:<rule>`, and SHALL report the other rules as usual.

#### Scenario: One rule approved
- **WHEN** a diff skips a test and removes a floor, and the rule `no-skipped-tests` is approved
- **THEN** only `no-lower-floor` is reported

### Requirement: Protected paths need a maintainer
The system SHALL fail a pull request that changes a workflow, CODEOWNERS, the guard scripts, the guard tests or the verdict specs unless the pull request carries the label `maintainer-approved`, and SHALL run the check scripts from a checkout of the base branch, not from the pull request.

#### Scenario: Workflow edited
- **WHEN** a diff changes `.github/workflows/quality.yml` and the pull request has no `maintainer-approved` label
- **THEN** the protected-path check fails and names the file

#### Scenario: Ordinary file edited
- **WHEN** a diff changes only files outside the protected paths
- **THEN** the protected-path check passes

### Requirement: One rules file states how agents work here
The repository SHALL have an `AGENTS.md` stating the product rules and the working method, and `CLAUDE.md` and `.github/copilot-instructions.md` that point to it without repeating it.

#### Scenario: Rules file present
- **WHEN** an agent opens the repository root
- **THEN** `AGENTS.md` exists and `CLAUDE.md` and `.github/copilot-instructions.md` refer to it
