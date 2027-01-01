## Why

The review of the contribution harness found no automatic check on the public API. An agent or contributor can remove an export, rename a CLI option, drop a field from a JSON schema or change a function's parameters, and every test stays green, because the tests describe the new code. The MCP schema snapshot does not help: it is regenerated in the same change.

## What Changes

- A committed baseline, `packages/rendercheck/api.baseline.json`, lists the public surface as sorted lines: the exports map and bin, every exported name of every entry point (with interface members and function parameter names), the CLI commands and options, the MCP tools and their input properties, and the properties, types and required lists of the JSON Schemas.
- `scripts/api-surface.mjs` computes the surface from the source and compares it with the baseline. A package test runs it on every pull request, so any difference fails, with removals and changes named.
- The diff rules gain `api-baseline-shrunk`: a pull request that removes or changes a line in the baseline fails unless a maintainer labels it `allow:api-baseline-shrunk`. Adding lines is normal. The baseline file is a protected path.

Regenerating the baseline in the same pull request no longer hides a removal, because the removed lines show up in the diff and fail that rule.

## Capabilities

### Modified Capabilities

- `change-safety-gates`: the public surface is pinned by a baseline and the baseline cannot shrink silently.

## Impact

- New: `packages/rendercheck/api.baseline.json`, `packages/rendercheck/scripts/api-surface.mjs`, a package test, one diff rule and one protected path, `AGENTS.md` wording.
- Not covered: parameter and member types (names only), behaviour of the CLI beyond its option names, and the default `verify` command (it has no name in the CLI source).
