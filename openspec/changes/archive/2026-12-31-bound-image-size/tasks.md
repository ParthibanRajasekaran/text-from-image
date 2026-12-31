# Tasks

## 1. Tests first

- [x] 1.1 Add `__tests__/core-verification-size.spec.ts`. Scenarios: Huge dimensions are an error, Odd rejections are exit 2. Verify: both fail on the current code.

## 2. Fix

- [x] 2.1 Read the declared size in `decodeImage` and reject above the limit. Scenario: Huge dimensions are an error. Verify: passes, with the CLI exit code 2 and small memory.
- [x] 2.2 Make the CLI error handler total. Scenario: Odd rejections are exit 2. Verify: passes.

## 3. Close

- [x] 3.1 Package tests, changelog entry, one pull request, archive after merge.
