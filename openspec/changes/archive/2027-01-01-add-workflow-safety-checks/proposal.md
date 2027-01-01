## Why

The workflows hold the repository's strongest powers: they publish to npm with provenance, deploy to production and read secrets. They are also read and edited by every contributor and agent. A review found that most actions are pinned only by a moving tag, that nothing stops a workflow from gaining secrets on a pull request trigger or interpolating untrusted text into a shell, and that nothing lists who may use `id-token: write`. A compromised or mistaken workflow edit is the largest blast radius in the repository.

## What Changes

- Every external action is pinned to a full commit SHA with the tag in a comment, and a test fails on any that is not. Dependabot already updates GitHub Actions, so the pins stay current.
- A test over `.github/workflows` checks, from the text of the files, that: each workflow declares `permissions`; no workflow uses `pull_request_target`; secrets other than the built-in token appear only in workflows on an allowlist; `id-token: write` appears only in the release workflow; and untrusted event fields (titles, bodies, branch names, commit messages) are never interpolated in a shell step, only passed through `env`.
- The allowlists are in the test, and the test file is a protected path, so widening one needs a maintainer.

## Capabilities

### Modified Capabilities

- `change-safety-gates`: workflows are checked for pinned actions, explicit permissions, limited secrets and safe interpolation.

## Impact

- `.github/workflows/*.yml` (pins only, no behaviour change), a new `src/test/workflowSafety.spec.ts`, its protected-path entry.
- Not covered: the content of third-party actions, and repository settings such as required reviewers for environments.
