## Why

The repository now takes outside contributions and a lot of agent-written code (Codex, Copilot, Claude Code). A review of the harness found that a change can weaken the checks that judge it and still pass them: a test can be skipped or deleted, a traceability floor lowered, a lint rule switched off, a workflow edited so the gate always passes, and nothing tells an agent the project's rules. Prose in a pull request template does not stop any of that.

## What Changes

This is the first slice of the safety net. Later slices (public API baseline, verdict honesty on the core path, changelog and spec requirement, dependency and network allowlist) are separate changes.

- A machine check, `scripts/check-diff-guards.mjs`, reads the diff of a pull request and fails when it adds a skipped, focused or todo test, removes more tests than it adds, lowers or removes a traceability floor, or adds an `eslint-disable` without a reason. A maintainer approves an exception with a label `allow:<rule>`.
- A check that fails when a pull request changes a protected path (workflows, CODEOWNERS, the ruleset docs, guard tests, specs of the verdict rules) without a maintainer label, and that runs the check scripts from a checkout of the base branch, so a pull request cannot edit the scripts that read it. The workflow file itself can only be protected by a required CODEOWNERS approval.
- One rules file for agents, `AGENTS.md`, with thin `CLAUDE.md` and `.github/copilot-instructions.md` files that point to it, stating the product rules and how to work here.

## Capabilities

### New Capabilities

- `change-safety-gates`: which changes to tests, floors, lint rules and protected paths fail the build, and how a maintainer approves an exception.

## Impact

- New files: `scripts/guards/diff-rules.mjs`, `scripts/check-diff-guards.mjs`, `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, a workflow job, tests.
- Behaviour for contributors: a pull request that removes a test or skips one fails until a maintainer labels it.
- Out of scope: GitHub settings (ruleset approvals, tag protection, environments), which are listed for the maintainer.
