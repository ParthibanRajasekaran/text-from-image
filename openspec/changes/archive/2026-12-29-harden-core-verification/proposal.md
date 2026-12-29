# Proposal

## Why

The product owner and QA rounds of 2026-12-28 found that the core of the SDK, the matchers and the `verify` and `read` commands, can give a false pass or crash, and that nothing written says what they must do. A corrupt or non-image file crashes the process with exit code 1, which collides with "assertion failed", and over MCP it kills the server. A mistyped threshold turns the check off. A `.not` assertion passes while the text is on screen but faint. A huge region fails a passing assertion. JSON piped to another program is cut at 64 KiB with exit 0. These are the failures a verification tool must not have, and the core has no acceptance spec, unlike the provenance reader.

## What Changes

- A new acceptance spec for the core: errors are exit code 2 or a returned error, never a crash; one validated image loader for every entry point; thresholds and regions are validated; absence checks are presence-only; missing language data gives a clear message; piped output is complete.
- Code changes to meet the spec in `packages/rendercheck`, tests first.
- Documentation of the exit-code contract for `verify` and `read`.

Out of scope (separate changes): substring matching of amounts, contrast measurement accuracy, per-line confidence, Cypress retry semantics, Unicode normalisation, `init` file handling, release and deploy hardening, and the site fixes.

## Capabilities

### New Capabilities
- `core-verification`: what `verifyText`, `recognize`, the matchers, `verify`, `read` and the MCP tools `verify_text` and `read_text` do with bad input, bad options and output piping.

### Modified Capabilities

## Impact

- `packages/rendercheck/src/core/{ocr,verify,image}.ts`, `src/cli/{run,index}.ts`, `src/mcp/server.ts`, `src/playwright/matcher.ts`, `src/provenance/load.ts` (data URL parameters), README and `STABILITY.md` wording on exit codes.
- Tests: new `__tests__/core-verification.spec.ts` and traceability test; existing CLI and MCP tests updated where they assumed the old behaviour.
- A patch release after merge (0.9.3). No change to documented options or report shapes.
