# Tasks

Tests first, titles `"core-verification: <Scenario name>"`.

## 1. Tests

- [x] 1.1 Add `packages/rendercheck/__tests__/core-verification-precision.spec.ts` for the five scenarios. Verify: each fails on the current code.

## 2. Code

- [x] 2.1 `containsWhole` and its use in the three places. Scenarios: Longer number is not a match, Substring still matches, Currency helper uses the boundary.
- [x] 2.2 Confidence from the matched words. Scenario: Icons on the line do not lower confidence.
- [x] 2.3 The contrast sentence. Scenario: Contrast failure explains the measurement.

## 3. Docs and close

- [x] 3.1 README (contrast bias, currency signs, number matching) and changelog; package and site tests; one pull request; archive.
