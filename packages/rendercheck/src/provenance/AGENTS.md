# Rules for the provenance reader

Read the root `AGENTS.md` first. These rules apply to everything in this folder.

- **Metadata only, offline.** No pixel analysis, no signature validation, no network. Never call an image "not AI", "real", "authentic" or "verified". Four outcomes only, and `conclusive` is always `false`.
- **Every limit lives in `limits.ts`.** Any new read, inflate, loop or listing needs a constant there, a test that reaches the limit, and a report warning when the limit cuts a result. A report must never hide an AI claim without a warning.
- **File text is untrusted.** It goes only into `untrusted_data` through `sanitiseUntrusted` in `report.ts`, never into a summary, field name or enum. Do not shorten the hidden-character list.
- **A bad file never throws.** Unreadable parts become `unreadable` signals or the outcome `invalid`. Add a case to the random-byte and truncation tests for any new parser.
- **Public shape is pinned.** Report fields and warning codes are in `api.baseline.json` and the schemas. Adding a warning code is allowed; changing an existing field is breaking.
- **Every behaviour has a scenario** in an OpenSpec change, and a test titled `"<capability>: <Scenario name>"`.
