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
- **No em dashes or en dashes** in site copy, docs or release notes (`npm run check:copy`).

## How to change behaviour

1. Behaviour changes start as an OpenSpec change under `openspec/changes/<name>/` (proposal, design, spec delta, tasks). `openspec validate <name> --strict` must pass.
2. Write the test first, titled `"<capability>: <Scenario name>"` exactly as in the spec, and watch it fail.
3. Make it pass with the smallest change. Do not rewrite unrelated code.
4. Add an entry under `[Unreleased]` in `packages/rendercheck/CHANGELOG.md` for anything a user can see.
5. Archive the change with `openspec archive <name> --yes` in its own pull request after merge.

## Checks to run before you push

- `npm test` at the root (site) and `npm test` in `packages/rendercheck` (SDK).
- `npm run check:copy` at the root.
- `npx eslint --max-warnings=0 <changed files>`.

## Public API is pinned

`packages/rendercheck/api.baseline.json` lists every export, CLI command and option, MCP tool and input property, and JSON Schema field. A test fails when the code and the baseline differ. If you add something public, run `node scripts/api-surface.mjs --write` in `packages/rendercheck` and review the added lines. Removing or changing something public is a breaking change: it needs a "Breaking" entry in the changelog and the label `allow:api-baseline-shrunk` from a maintainer.

## Do not weaken the safety net

These fail the `Change safety` check unless a maintainer labels the pull request:

- Adding `.skip`, `.only`, `.todo` or `skipIf` to a test, or removing more tests than you add.
- Lowering or removing a floor in a `*traceability*` spec.
- Adding `eslint-disable` without a reason after `--`.
- Editing workflows, CODEOWNERS, the guard scripts and tests, the verdict specs, or the MCP schema snapshot (needs the label `maintainer-approved`).

If a check is wrong, say so in the pull request and leave the check as it is. Do not edit it to get green.

## Releases

Only a maintainer tags a release. Do not change version numbers, `server.json` or release notes except in a release pull request.

## Commits and pull requests

Conventional commits, lowercase, short, one logical change each. Fill in the pull request template honestly.
