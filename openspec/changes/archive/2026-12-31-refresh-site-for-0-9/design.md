# Design

## Decisions

1. **Derive, do not type.** The current version comes from `RENDERCHECK_VERSION` (injected from `package.json`), which the Developers page already shows in its header. The state card uses it too. `llms.txt` is a static file, so it simply drops the hand-typed version.
2. **Link to the repository for references.** The CLI reference, the stability policy and the schemas live in the package. The site links to them on GitHub (the schemas are also served from `/schemas/`) instead of copying their content, so there is one source of truth. A test checks the links exist.
3. **Say what the log does.** The log writes one line when a command completes with a result (CLI) or when a tool call finishes (MCP, including errors). A failed CLI run that never reaches a result writes nothing, so the pages say "each completed run".
4. **Product and About get short additions, not rewrites.** One section on the Product page and one bullet on About, each linking to the Provenance page and the developer docs. Larger positioning work on those pages is a separate design change.
5. **Exit codes in the agents section.** It is where an agent reads how to call the tool and how to read the result.

## Risks

- Copy drifts again at the next release. Mitigation: the scenarios compare the page text with the package (version, Cypress versions, usage-log fields) so a mismatch fails a test.
