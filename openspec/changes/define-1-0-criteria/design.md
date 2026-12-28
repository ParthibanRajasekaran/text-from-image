# Design

## Decisions

1. **A checklist, not a date.** 1.0 is decided by evidence. The document lists criteria, each marked met or not met, and the version is bumped only when every item is met. No target date is written.
2. **Evidence links are tested.** An item marked met must link to a file that exists in the repository, so the checklist cannot drift into assertion. A test reads the document and checks this.
3. **One status line, four places.** The README, the package README, the home page status section and the header badge tooltip carry the same three facts: version line 0.x; provenance commands and tools covered by `STABILITY.md`; matchers and the verify and read commands can still change. The wording lives in one exported constant used by the site components, and the two READMEs are checked against it by the test.
4. **The badge stays while any item is unmet.** The header badge is not removed by this change. The change makes the reason precise instead of a pill with no explanation.
5. **No product change.** The change adds a document, a constant and tests. Raising a stability promise for the matchers is separate work, tracked as checklist items.
6. **Adoption evidence is permission-based.** The item links to a record in `docs/evidence` that names who, what, and the permission given. Without that, the item stays not met, and nothing is written for it.

## Draft checklist (final list is set after the product owner assessments)

| # | Criterion | State today | Evidence now |
| --- | --- | --- | --- |
| 1 | `STABILITY.md` covers the Playwright and Cypress matchers, with tests that enforce each promise | Not met | `STABILITY.md` excludes them |
| 2 | `STABILITY.md` covers the `verify` and `read` commands, flags and exit codes, with tests | Not met | `STABILITY.md` excludes them |
| 3 | The provenance commands, tools and JSON are covered by the policy and by schemas | Met | `packages/rendercheck/STABILITY.md`, `packages/rendercheck/schemas` |
| 4 | Every row of the published compatibility matrix is run in CI | Not met | README says Cypress 13 and 16.7.0, Electron, Linux |
| 5 | OCR accuracy limits and supported languages are stated in the package README | Not met | only English data ships; limits partly stated |
| 6 | A documented upgrade and deprecation path | Partly | `STABILITY.md` removals section; no per-release upgrade notes |
| 7 | Real adoption evidence recorded with permission | Not met | none recorded |
| 8 | Releases are signed and reproducible from CI | Met | `.github/workflows/release-rendercheck.yml` |

## Risks

- The checklist grows a criterion nobody can meet. Mitigation: criteria come from the product owner assessments and each must name a test or document that would satisfy it.
- Wording drifts in one of four places. Mitigation: the consistency test reads all four.
