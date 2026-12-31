# Proposal

## Why

The QA round of 2026-12-28 found three ways the core verdict can be wrong on a money check, which is the headline use of the product. A wrong amount passes when the screen shows a longer number (`$14.00` passes on `$14.001`, `1.234,50 €` on `11.234,50 €`, `Total: $14` on `Total: $140.00`), because matching is by substring with no boundary. Correct text fails `LOW_CONFIDENCE` when icons or other scripts share its line (`✔ 🛒 Total: $14.00 ★★★` scores 49%), because confidence is averaged over every word on the line and not over the words that were matched. And a contrast failure says nothing about the fact that the ratio is measured from anti-aliased pixels, so small or thin text reads lower than its CSS colours (up to 3.6 times lower for a thin font at 1x), which led QA to call correct designs failures.

## What Changes

- A match must not be a piece of a longer number. A decimal or thousands separator followed by a digit, a digit, or the minus sign of a negative number next to the match makes it a different number, so `$14` is no longer found in `$14.99` or `$14,000`, `14.00` not in `-14.00`, and `234.50` not in `1,234.50`. This applies to every assertion path (`verify`, `toShowText`, `cy.matchText`, and through them `toShowCurrency` and `toShowDate`), the line search and the currency and date explanations. The DOM comparison stays a substring test, because inline elements can make `innerText` differ from the screen. Matching is otherwise still by substring, so an assertion for `$14` now needs the screen to show exactly `$14`, not `$14.00`; the changelog says so.
- Confidence and contrast are both measured on the matched words.
- A contrast failure adds one line that says the ratio is measured from the rendered pixels and that small or thin text can read lower, with the two remedies (a device scale factor of 2, or a lower threshold).
- The README says the same about contrast, and that the English OCR data cannot read some currency symbols (for example the rupee and won signs), so a currency assertion for those should use the ISO code with `display: 'code'`.

Out of scope: changing how contrast is measured (the bias is conservative: it can fail good text, not pass bad text, and changing it needs calibration data), adding OCR languages, and the matching of non-numeric text.

## Capabilities

### New Capabilities

### Modified Capabilities
- `core-verification`: numbers are matched whole, confidence comes from the matched words, and a contrast failure explains how it was measured.

## Impact

- `packages/rendercheck/src/core/verify.ts`, `src/core/text.ts` (a small helper), README and changelog; tests `__tests__/core-verification-precision.spec.ts`. Suites that rely on a number matching a longer number (the example specs, fixtures) are checked.
- Behaviour change: an assertion that passed only because of adjacent digits now fails. That is the intent and the changelog says so.
