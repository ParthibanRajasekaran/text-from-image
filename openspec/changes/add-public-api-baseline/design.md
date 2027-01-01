## Context

Surface checks that compare code with a snapshot regenerated in the same change cannot see a removal. The comparison has to be with something the change does not control, or the change has to show the removal where a reviewer and a gate read it.

## Decisions

**Baseline in the repository, removals visible in the diff.** The baseline is a flat JSON object of sorted string arrays, one entry per line, so a removal is a removed line in the pull request diff. The diff rule `api-baseline-shrunk` reads those lines: a removed line that is not just its own re-added version (trailing comma changes) fails. Additions pass.

**The test demands equality, not just "no removals".** If code gains an export that is not in the baseline, the test fails and says to run `--write`. The extra step makes each addition a visible baseline line too.

**Use the TypeScript compiler for exports.** Regular expressions over source cannot see re-exports or types. The checker lists every exported symbol, its kind, interface members and call signature parameter names, from the source entry files named by the `types` paths in the exports map.

**Names, not types.** Member and parameter names are stable and readable. Full type text is noisy across TypeScript versions. A change of a type that keeps the names is left to review and the existing tests.

**Schemas by path.** Each JSON Schema is flattened to `path type`, `path const`, `path enum`, `path required` and `path ref` lines, so a dropped property, a changed type or a newly required field each show as a changed line.

## Risks

- A TypeScript upgrade could change how the checker lists a symbol. The test would then fail with a clear difference; the fix is to regenerate and review the diff.
- The CLI default command `verify` has no name in the source, so it is not listed.
