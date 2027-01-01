## Why

CI is the gate for every contributor and every agent, but CI answers after the push. Claude Code can run commands before a tool call and when it stops, so a wrong edit can be refused, and a finished turn can be checked, while the agent can still fix it. Anthropic's own guidance separates advice in `CLAUDE.md` from hooks that run every time. Other agents (Codex, Copilot) have no equivalent here, so CI stays the only shared gate and the hooks are an early warning for Claude Code sessions.

## What Changes

- A committed `.claude/settings.json` with two hooks.
- `PreToolUse` on file edits: refuses an edit to a protected path (the same list `Change safety` uses, read from one place) unless the session was started by a maintainer with `RENDERCHECK_MAINTAINER=1`.
- `Stop`: when the agent finishes, runs the diff rules (weakened tests, secrets, local paths, emails, changelog and spec requirement, API baseline) over the working tree against the merge base with `origin/main`, and if any rule fires, stops the agent from finishing and shows it the findings. It runs once per turn, not in a loop.
- The hook logic is in small pure functions with tests.

## Capabilities

### Modified Capabilities

- `change-safety-gates`: Claude Code sessions are warned early by hooks that reuse the CI rules.

## Impact

- `.claude/settings.json`, `.claude/hooks/*.mjs`, a test, protected-path entries, `AGENTS.md`.
- `.claude/settings.local.json` stays untracked and personal.
- Limits: hooks only run in Claude Code, and a session can run without them; CI is still the gate.
