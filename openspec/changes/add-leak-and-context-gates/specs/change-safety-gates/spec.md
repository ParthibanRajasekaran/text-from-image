## ADDED Requirements

### Requirement: Secrets and personal data are not added
The system SHALL fail a pull request whose diff adds a token, a private key header or a secret-looking assignment, adds a file named like an environment, key or credentials file, adds a home directory path of a named user, or adds an email address other than a noreply or example address, unless a maintainer has approved that rule for the change.

#### Scenario: Token added
- **WHEN** a diff adds a line containing a GitHub, npm, AWS or Slack token, or a private key header
- **THEN** the check reports rule `no-secrets` and fails

#### Scenario: Secret file added
- **WHEN** a diff adds a file named `.env` or `server.pem`
- **THEN** the check reports rule `no-secret-files` and fails, and `.env.example` passes

#### Scenario: Local path added
- **WHEN** a diff adds a line with a path under `/Users/` or `/home/` that starts with a person's name
- **THEN** the check reports rule `no-local-paths` and fails, and a placeholder such as the CI runner's home passes

#### Scenario: Personal email added
- **WHEN** a diff adds a line with an ordinary email address
- **THEN** the check reports rule `no-personal-email` and fails, and a noreply or example address passes

### Requirement: The rules file stays short and true
The system SHALL keep `AGENTS.md` at 150 lines or fewer, SHALL fail when it names a repository path or an `npm run` script that does not exist, and SHALL keep rules for a sensitive area in a scoped `AGENTS.md` next to that code.

#### Scenario: Rules file too long
- **WHEN** `AGENTS.md` has more than 150 lines
- **THEN** the test fails

#### Scenario: Rules file names a missing path
- **WHEN** `AGENTS.md` names a path or script that does not exist
- **THEN** the test fails and names it

#### Scenario: Scoped rules present
- **WHEN** an agent works in `packages/rendercheck/src/provenance/` or `packages/rendercheck/src/core/`
- **THEN** an `AGENTS.md` in that directory states its rules
