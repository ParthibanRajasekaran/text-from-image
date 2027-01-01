## Why

Behaviour changes to the SDK need two records: a CHANGELOG entry so users see what changed, and an OpenSpec change so the behaviour is agreed before it is built. Today both are checkboxes in a pull request template. An agent that edits `packages/rendercheck/src/**` can skip both, and the next release then ships a change nobody wrote down.

## What Changes

- Rule `no-changelog`: a pull request that changes a file under `packages/rendercheck/src/` without changing `packages/rendercheck/CHANGELOG.md` fails.
- Rule `no-spec-change`: the same pull request fails unless it also adds or changes a file under `openspec/changes/` or `openspec/specs/`.
- A maintainer approves a pure refactor or a fix with `allow:no-changelog` or `allow:no-spec-change`.
- The two rules read the list of changed files, so they work with the existing check and its labels.

## Capabilities

### Modified Capabilities

- `change-safety-gates`: SDK source changes must carry a changelog entry and a spec change.

## Impact

- `scripts/guards/diff-rules.mjs`, `src/test/diffGuards.spec.ts`, `AGENTS.md` wording.
- Archive and release pull requests do not touch `packages/rendercheck/src/`, so they are unaffected.
- Out of scope: judging whether the changelog text is good.
