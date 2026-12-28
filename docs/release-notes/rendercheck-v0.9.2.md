# RenderCheck v0.9.2

Package: `@rendercheck/sdk`.

## Fixed

- Strict TypeScript compatibility for Cypress plugin registration, without making Cypress a mandatory dependency.
- Refresh element DOM text with each retry, rather than comparing a later screenshot against stale DOM text.

## Documentation and verification

- Clarify the Cypress screenshot artifact lifecycle and Cypress Cloud recording considerations.
- Explain the RenderCheck retry window, interval and independence from Cypress's default command timeout.
- Add packed-SDK strict TypeScript consumer checks for Cypress 13 and 16.7.0 and targeted retry regression coverage.

These changes follow the independent technical review in [Cypress documentation PR #7226](https://github.com/cypress-io/cypress-documentation/pull/7226#pullrequestreview-6533774878).

## Install after publication

```sh
npm install --save-dev @rendercheck/sdk@0.9.2
```

## Limits

The SDK remains in developer beta. OCR and provenance limitations are unchanged. Provenance is metadata-only and non-conclusive, and does not validate signatures or identify AI-generated pixels. Cypress controls screenshot artifact handling; local OCR does not mean screenshots stay local if recording to Cypress Cloud.

See the [SDK changelog](https://github.com/ParthibanRajasekaran/rendercheck/blob/main/packages/rendercheck/CHANGELOG.md) for the complete history.
