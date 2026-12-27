# Design

## Decisions

1. **Hand-written schemas, tested against the code, not generated from it.** Generating from TypeScript types would make the schema follow whatever the code does, including mistakes. A hand-written schema is a separate statement of the contract, and the conformance and drift tests check the two against each other. Cost: two places to edit when a field is added, and the drift test makes forgetting one impossible.
2. **Three schemas, each self-contained.** Provenance report, comparison, folder comparison. Shared pieces (the outcome enum, signal object) are repeated and kept equal by a test, so a consumer can fetch one file and need no `$ref` resolution across URLs.
3. **Closed vocabulary, open objects.** Enum values and constants are closed (`outcome`, `headline`, `conclusive: false`). Objects do not set `additionalProperties: false`, so adding a field in a later release does not break a consumer that validates. The drift test compares emitted keys with the declared ones, so the schema is still kept exact for the maintainer.
4. **`report_version` is the compatibility switch.** It is a constant in each schema. A change that removes or renames a field, changes a type or removes an enum value bumps it, and the old schema file stays in place with its version in the file name (`provenance-report.v1.schema.json`). Adding an optional field or an enum value does not bump it (consumers are told to ignore what they do not know). Enum additions are called out in the policy because they can affect a `switch`.
5. **Text is not a contract.** The text output and the wording of `summary`, `notice` and `prohibited_uses` are excluded from the promise, so the maintainer can improve wording. The schemas declare these fields as strings and nothing more. Scripts are told to branch on `outcome`, `headline` and the exit code.
6. **Pre-1.0 honesty.** The package is 0.x. The policy says that until 1.0 a breaking change to a stable surface bumps the minor version, is listed under a "Breaking" heading in the CHANGELOG, and bumps `report_version` when the JSON shape breaks. It does not claim semver guarantees the project has not earned.
7. **One identifier per file.** Each schema has an `$id` under `https://getrendercheck.com/schemas/`, and the site serves the same bytes. A test compares the site copy with the package copy so the two cannot differ. The package copy is the source of truth.
8. **Validator is a dev dependency only.** `ajv` (MIT) runs in tests. Nothing is added to the runtime path, so offline behaviour and install size are unchanged. A test reads the built package `exports` and `files` and fails if a schema is missing from the tarball list.
9. **MCP results.** The MCP tools return the same JSON text as the CLI `--json`. The conformance test calls the tool handlers in process and validates the parsed result, so MCP is covered by the same schemas.

## Risks

- A schema that is too loose proves nothing. Mitigation: each required key is listed, enums and constants are checked, and the tests include mutation checks (a deliberately wrong output must fail validation).
- A schema that is too strict breaks consumers on additive changes. Mitigation: decision 3.
- Promising stability too early. Mitigation: decision 6 and an explicit list of what is not promised.
