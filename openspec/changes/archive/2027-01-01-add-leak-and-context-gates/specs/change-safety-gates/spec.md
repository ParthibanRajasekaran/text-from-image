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

### Requirement: The rules read diffs reliably
The system SHALL read changed paths correctly when they contain spaces, quotes or a trailing tab, SHALL NOT read a content line that looks like a file header as one, SHALL recognise skipped tests written as `.fixme`, `.concurrent.skip`, `ctx.skip()`, a split `.skip(` line or `['skip']`, and SHALL compare the API baseline under each key, not across the whole file.

#### Scenario: Path with spaces
- **WHEN** a diff adds a skipped test in a file whose path contains a space or a quote
- **THEN** the check reports rule `no-skipped-tests`

#### Scenario: Header-like content line
- **WHEN** a hunk contains an added line that reads like a `+++ b/` header before a skipped test
- **THEN** the file path is unchanged and the skipped test is reported

#### Scenario: Other skip forms
- **WHEN** a diff adds `test.fixme(` or `it.concurrent.skip(` to a test file
- **THEN** the check reports rule `no-skipped-tests`

#### Scenario: Baseline reordered
- **WHEN** a name is moved from one baseline key to another
- **THEN** the check reports rule `api-baseline-shrunk` for the key that lost it

#### Scenario: Spec requirement removed
- **WHEN** a diff removes a `### Requirement:` or `#### Scenario:` heading from a main spec and does not add it back
- **THEN** the check reports rule `spec-requirement-removed`, and editing the text under a heading passes

#### Scenario: Secret file without added text
- **WHEN** a pull request adds an empty `.env.local` or a binary `server.pem`
- **THEN** the check reports rule `no-secret-files`
