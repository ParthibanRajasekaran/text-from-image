## 1. Tests first

- [x] 1.1 Add `packages/rendercheck/__tests__/provenance/bound-work.spec.ts` with a failing test for each scenario, titled `"ai-image-provenance: <Scenario name>"`: Damaged chunks use the budget, Signals over the listing cap, Claim past the listing cap is still listed, Summary matches claims past the cap, CDATA claim, CDATA is literal, and (provenance-comparison) Report with unlisted signals. Confirm each fails on main.

## 2. Implementation

- [x] 2.1 `pngtext.ts`: charge a failed inflation to the budget (Damaged chunks use the budget).
- [x] 2.2 `limits.ts` and `assess.ts`: `MAX_SIGNALS_LISTED = 1000`, counters for signals read and AI claims, guarantee of one listed claim, warning `signals_not_all_listed` (Signals over the listing cap, Claim past the listing cap is still listed, Summary matches claims past the cap).
- [x] 2.3a `compare.ts`: a report with `signals_not_all_listed` counts as an incomplete scan (Report with unlisted signals).
- [x] 2.3 `xmp.ts`: read CDATA text in source type and provenance elements literally (CDATA claim, CDATA is literal); update the header comment.

## 3. Regression and docs

- [x] 3.1 Existing scenarios stay green: Inflate budget used up, Many unreadable signals, and the whole provenance suite. Add the existing-behaviour check that an unterminated CDATA section is still unreadable.
- [x] 3.2 README limits, `STABILITY.md` if it lists warning codes, CHANGELOG Unreleased, site limits text if it repeats the limits, and the traceability test floors if counts change.
