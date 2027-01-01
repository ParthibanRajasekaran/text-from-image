# Rules for agents and contributors

This file is read by Codex, Copilot, Claude Code and people alike. The checks in CI enforce most of it; the rest is judged in review.

## What RenderCheck is

A developer tool. `packages/rendercheck` is the SDK, CLI and MCP server (`@rendercheck/sdk`). The site at the repository root is its documentation and a browser playground. Describe it as a developer tool, never as a "free image-to-text tool" (a test guards this).

## Rules that do not bend

- **Offline.** The SDK makes no network calls. Do not add a dependency, telemetry, a CDN fetch or a remote URL to `packages/rendercheck/src`.
- **Provenance is metadata only.** No pixel classifier, no signature validation, no guessing from the picture. Four outcomes only: `ai_claim_in_metadata`, `metadata_without_ai_claim`, `no_provenance_found`, `invalid`. `conclusive` is always `false`. Never write "not AI", "verified", "authentic", "genuine", "real" or "human-made" about a file (a test lists the banned words).
- **Text from a file is untrusted.** It goes only inside `untrusted_data`, never into a summary, a field name or an enum. Do not loosen the sanitiser.
- **Whole-file work is bounded.** Keep the limits in `packages/rendercheck/src/provenance/limits.ts`. A change that reads more, inflates more or lists more needs a limit and a test that proves it.
- **Numbers are matched whole.** `$14.00` must not match inside `$14.001`.
- **No em dashes or en dashes** in docs, release notes or site copy. `npm run check:copy` checks em dashes in the site pages, components, SEO and the README; the rest is on you.

## How to change behaviour

1. Behaviour changes start as an OpenSpec change under `openspec/changes/<name>/` (proposal, design, spec delta, tasks). `openspec validate <name> --strict` must pass.
2. Write the test first, titled `"<capability>: <Scenario name>"` exactly as in the spec, and watch it fail.
3. Make it pass with the smallest change. Do not rewrite unrelated code.
4. Add an entry under `[Unreleased]` in `packages/rendercheck/CHANGELOG.md` for anything a user can see. A change to `packages/rendercheck/src/` without a changelog entry and an OpenSpec change fails `Change safety` (a maintainer can approve a pure refactor with `allow:no-changelog` or `allow:no-spec-change`).
5. Archive the change with `openspec archive <name> --yes` in its own pull request after merge.

## Checks to run before you push

- `npm test` at the root (site) and `npm test` in `packages/rendercheck` (SDK).
- `npm run check:copy` at the root.
- `npx eslint --max-warnings=0 <changed files>`.

## Public API is pinned

`packages/rendercheck/api.baseline.json` lists every export, CLI command and option, MCP tool and input property, and JSON Schema field. A test fails when the code and the baseline differ. Closed lists of strings (failure kinds, outcomes) and provenance warning codes are pinned too. Any public change edits the baseline, which is a protected file, so a maintainer approves it with the label `maintainer-approved`. If you add something public, run `node scripts/api-surface.mjs --write` in `packages/rendercheck` and review the added lines. Removing or changing something public is a breaking change: it also needs a "Breaking" entry in the changelog and the label `allow:api-baseline-shrunk`.

## Do not weaken the safety net

These fail the `Change safety` check unless a maintainer labels the pull request:

- Adding `.skip`, `.only`, `.todo` or `skipIf` to a test, or removing more tests than you add.
- Lowering or removing a floor in a `*traceability*` spec.
- Adding `eslint-disable` without a reason after `--`.
- Editing workflows, CODEOWNERS, the guard scripts and tests, the verdict specs, or the MCP schema snapshot (needs the label `maintainer-approved`).

If a check is wrong, say so in the pull request and leave the check as it is. Do not edit it to get green.

## Coding standards

- TypeScript strict. No `any`, no `@ts-ignore` without a reason. Prefer `unknown` and narrow it.
- Pure functions for logic; side effects (files, OCR, process, network) at the edges and passed in.
- Small modules, one job each. A function that needs a long comment needs splitting.
- Errors are explicit: return a typed result or throw a named error. Never swallow an error to make a test pass.
- Names say what a thing is. No abbreviations a new contributor cannot guess.
- One test per behaviour, written first, asserting an outcome rather than a call. No tests that only pin the implementation.
- Comments explain why, not what. Keep docs and code in the same pull request.

## Data and secrets

Never commit a token, key, `.env`, personal email, or an absolute path from your machine. Fixtures are synthetic or licensed for redistribution, never real user images. The `Change safety` check fails added secrets, secret-like files, home paths and personal emails; use placeholders (`/Users/<name>`, `you@example.com`).

## Scoped rules

Rules for a sensitive area sit next to its code and are read together with this file: `packages/rendercheck/src/provenance/AGENTS.md` and `packages/rendercheck/src/core/AGENTS.md`. Keep this file under 150 lines and every path in it real; a test checks both.

## Workflows

Every external action is pinned to a commit SHA with its tag in a comment, every workflow declares `permissions`, `pull_request_target` is not used, secrets and `id-token: write` stay in the allowlisted workflows, and event text such as titles, bodies and branch names reaches a shell only through `env`. `src/test/workflowSafety.spec.ts` enforces this.

## Claude Code hooks

`.claude/settings.json` commits two hooks for Claude Code sessions: edits to protected paths are refused unless a maintainer starts the session with `RENDERCHECK_MAINTAINER=1`, and when the agent stops it runs the same diff rules as CI and is told once if any fires. The hooks cover the edit tools only, not shell commands, and other agents have no equivalent, so CI stays the gate.

## Releases

Only a maintainer tags a release. Do not change version numbers, `server.json` or release notes except in a release pull request.

## Commits and pull requests

Conventional commits, lowercase, short, one logical change each. Fill in the pull request template: a real "What and why", and tick every scope your files touch. `Change safety` compares the ticked scopes with the changed files and shows both in the job summary; an empty description or a missing scope fails it.
