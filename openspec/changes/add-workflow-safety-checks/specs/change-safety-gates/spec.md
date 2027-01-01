## ADDED Requirements

### Requirement: Workflows are pinned, scoped and injection-safe
The system SHALL fail the tests when a workflow uses an external action not pinned to a 40-character commit SHA, lacks a top-level `permissions` key, uses `pull_request_target`, uses a secret other than the built-in token outside an allowlisted workflow, uses `id-token: write` outside the release workflow, or interpolates an untrusted event field (title, body, branch name, commit message, author) anywhere except an `if:` condition or an `env:` assignment.

#### Scenario: Unpinned action
- **WHEN** a workflow uses `actions/checkout@v7`
- **THEN** the test fails and names the file and the action

#### Scenario: Missing permissions
- **WHEN** a workflow has no top-level `permissions` key
- **THEN** the test fails and names the file

#### Scenario: Secret in an unlisted workflow
- **WHEN** a workflow that is not on the allowlist uses `secrets.NPM_TOKEN`
- **THEN** the test fails and names the file

#### Scenario: Untrusted text in a shell step
- **WHEN** a `run:` step interpolates the pull request title or head branch name
- **THEN** the test fails and names the line

#### Scenario: Current workflows comply
- **WHEN** the tests run on the repository
- **THEN** every workflow passes all of these checks
