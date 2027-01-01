# change-safety-gates Specification

## Purpose

Keep the repository safe from changes that remove its own protections, whoever or whatever writes them (people, Codex, Copilot, Claude Code). A pull request is read as a diff by machine checks that fail when it skips or deletes tests, lowers a floor, suppresses lint without a reason, edits a protected path without a maintainer, shrinks the pinned public API, or adds secrets and personal data. The rules file for agents stays short and true.

## Requirements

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

### Requirement: SDK wording never claims what OCR cannot know
The system SHALL fail the tests when any string or template literal in the SDK source, or any failure message produced by `verifyText`, contains a banned word or phrase from the honest-wording list, and SHALL fail when `FailureKind` is not exactly `NOT_FOUND`, `LOW_CONFIDENCE`, `INSUFFICIENT_CONTRAST` and `DOM_MISMATCH`.

#### Scenario: Banned word in source text
- **WHEN** a source literal reads "the image is authentic"
- **THEN** the scan reports it with its file and line

#### Scenario: Source text is honest
- **WHEN** the scan runs over the SDK source
- **THEN** it reports nothing

#### Scenario: Failure messages are honest
- **WHEN** each failure kind is produced with mocked OCR
- **THEN** none of the four messages contains a banned word

#### Scenario: Failure kinds are a closed list
- **WHEN** a fifth failure kind is added to `FailureKind`
- **THEN** the test fails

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

### Requirement: Claude Code sessions are guarded by committed hooks
The repository SHALL commit Claude Code hooks that refuse an edit to a protected path unless `RENDERCHECK_MAINTAINER=1` is set, and that, when the agent stops, run the diff rules over the working tree and block the stop once with the findings. The hooks SHALL use the same protected-path list and the same rules as the CI check, and SHALL do nothing when git or the base ref is unavailable.

#### Scenario: Protected edit refused
- **WHEN** an agent edits `.github/workflows/quality.yml` and the maintainer switch is not set
- **THEN** the hook exits with the block code and names the file

#### Scenario: Maintainer edit allowed
- **WHEN** the same edit is made with `RENDERCHECK_MAINTAINER=1`
- **THEN** the hook allows it

#### Scenario: Ordinary edit allowed
- **WHEN** an agent edits `packages/rendercheck/src/core/text.ts`
- **THEN** the hook allows it

#### Scenario: Findings block the stop once
- **WHEN** the working tree contains a skipped test and the agent stops for the first time
- **THEN** the stop hook blocks with the finding, and a second stop in the same turn is not blocked

#### Scenario: No base, no block
- **WHEN** the base ref cannot be found
- **THEN** the stop hook allows the stop
