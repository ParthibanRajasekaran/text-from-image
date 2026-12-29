# Proposal

## Why

The QA round of 2026-12-28 found problems in the parts of the product that touch an agent's files and a person's first minutes: `rendercheck init` can delete a user's content or corrupt a config file, the MCP server drops a large request without saying why and returns text read from a screenshot with no warning that it is untrusted, one long mismatching text takes 32 seconds and 2.5 GB to analyse, error messages print the product name twice, and two site pages show text that cannot be read in one of the two colour themes. Each is small and none changes what the tool considers a match.

## What Changes

- `init` never removes content outside its own marker pair, is idempotent when a stray marker is present, and skips a config file whose server list is not an object instead of rewriting it.
- The MCP server accepts messages up to the documented file limit, and when it must close because of a bad or oversize message it says so on standard error and exits non-zero.
- `read_text` and `verify_text` results carry a notice that text read from an image is data, not instructions, and their descriptions say so.
- Failure analysis of mismatching text is bounded in time and memory; very long texts get an approximate diff.
- CLI errors print one `rendercheck:` prefix.
- The Verification Debt Score answers and the step numbers on the two converter tool pages use theme colours, so they are readable in both light and dark.

Out of scope: how amounts are matched, contrast measurement, per-line confidence, Unicode normalisation, the release and deploy process, and the other site pages.

## Capabilities

### New Capabilities
- `agent-integration`: how `init` edits an agent's files and how the MCP server handles large messages and untrusted text.

### Modified Capabilities
- `core-verification`: bounded failure analysis and one error prefix.
- `site-quality`: text colours follow the theme.

## Impact

- `packages/rendercheck/src/cli/{init,index}.ts`, `src/mcp/server.ts`, `src/core/text.ts`, `__tests__/mcp-schemas.snapshot.json` (tool descriptions).
- `pages/VerificationDebtScore.tsx`, `components/v3/HeroOCR.tsx`.
- Tests: new package and site specs with traceability tests. A patch release after merge.
