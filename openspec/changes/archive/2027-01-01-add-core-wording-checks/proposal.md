## Why

The honest-wording rules (never say "authentic", "verified", "genuine", "not AI" and similar) are tested only on the provenance path. The core `verify` path, the matchers, the CLI and the MCP server can gain a message such as "this screen is verified" or a fifth failure kind and no test notices.

## What Changes

- A test reads every string and template literal in the SDK source (core, CLI, MCP, Playwright and Cypress matchers, provenance) with the TypeScript parser and fails on any banned word or phrase, using the same list as the provenance checks.
- A test produces the message of each of the four failure kinds with mocked OCR and fails on any banned word.
- A test pins `FailureKind` to the four documented kinds.
- An allowlist exists for a justified exception and starts empty.

## Capabilities

### Modified Capabilities

- `change-safety-gates`: wording is checked on the whole SDK path, not only provenance.

## Impact

- New `packages/rendercheck/__tests__/core-wording.spec.ts`. No SDK behaviour changes.
- Limits: the scan reads literals, so a message built from pieces ("authen" + "tic") is not seen; the runtime message test covers the four failure messages.
