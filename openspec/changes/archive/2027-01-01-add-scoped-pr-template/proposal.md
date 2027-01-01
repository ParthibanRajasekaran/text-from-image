## Why

A pull request description is where a contributor, or an agent, says what the change is for and what it touches. Today the template is a generic checklist that nothing reads. Reviewers and gates cannot tell the declared scope from the real one, and an empty description passes. With outside contributors and agent-written pull requests, the scope needs to be declared, checked against the files changed, and shown to the reviewer.

## What Changes

- A new pull request template with three parts: What and why, a Scope list (SDK behaviour, provenance reader, site or playground, docs or OpenSpec, CI scripts or settings, release or dependencies), and a short safety checklist.
- A check in `Change safety` that fails a description with no real What and why text, no ticked scope, or a scope that does not cover the files changed (for example SDK source changed but neither SDK behaviour nor provenance ticked). Dependabot pull requests are exempt. A maintainer can approve an exception with `allow:pr-description` or `allow:pr-scope`.
- The check writes the scope it found (declared and implied by the files) to the job summary, so the reviewer sees it without reading the diff.

Automatic labels are not part of this: labelling a pull request from a fork needs the `pull_request_target` trigger, which GitHub blocks by default on public repositories.

## Capabilities

### Modified Capabilities

- `change-safety-gates`: pull requests declare their scope and the declaration is checked against the changed files.

## Impact

- New: `.github/pull_request_template.md` (replaced), `scripts/guards/pr-rules.mjs`, `scripts/check-pr-description.mjs`, a step in `.github/workflows/guards.yml`, tests, protected-path entries.
- The description is attacker-controlled text. It reaches the script only through an environment variable and is never interpolated into a shell.
