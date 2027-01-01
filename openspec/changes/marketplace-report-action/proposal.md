# Proposal

## Why
The existing nested action can annotate failures but cannot be discovered as a root GitHub Marketplace action. Missing reports also look like a passing test.

## What Changes
Add a root composite action reusing the existing local report reader, with opt-in artifact upload. Keep the nested action available. A zero count means no records found, not that tests ran or passed.

## Capabilities
### New Capabilities
- `ci-reporting`: consumer-facing GitHub Action that reads already-generated reports.

## Impact
Root metadata, shared report summary, docs and tests. No package release or marketplace submission.
