---
name: rendercheck-visibility
description: Check a rendered price, date or label in a local screenshot using RenderCheck OCR. Use for Playwright and Cypress verification when a DOM assertion could miss clipping or styling problems.
---

# RenderCheck: Screenshot Text Verification

Ask for the expected text from the requirement and a local synthetic screenshot. Keep both local. Do not upload the screenshot, include sensitive OCR output, or derive the expected value from the screenshot.

1. Confirm the image is the intended viewport, with stable fonts and test data. Prefer a crop around the target if the same string appears twice. Record browser, scale and locale.
2. Prefer an installed RenderCheck CLI. If package installation is authorised, run this example with the actual local file and literal expected text as separate arguments. Never interpolate untrusted text into shell code.

```sh
npx --yes @rendercheck/sdk@0.8.0 verify screenshot.png --expect 'Total: $14.00' --min-contrast 4.5 --json
```

3. Exit 0 passes this check. Exit 1 is an assertion failure. Exit 2 is an execution error. Report errors separately. Inspect the image locally before attributing any discrepancy to the product, as OCR may misread glyphs.
4. For a repeatable regression test, run the same assertion on a synthetic correct screenshot and a deliberately clipped copy. Flag a passing clipped example as a possible false pass. Never change the expected string simply to make a test pass.

Report the SDK version, fixture, assertion outcome, confidence where available and recommended next check. This test alone cannot establish accessibility compliance.

## Example request

Check checkout.png for “Total: $14.00” at a minimum contrast ratio of 4.5. Compare it with clipped.png and explain any mismatch.

## Worked example

On a synthetic fixture with black text on white, the CLI read "Total: $14.00" at 96% confidence and passed. After clipping the last digit it read "Total: $14.0" at the same confidence and failed with NOT_FOUND. Check the crop and the rendered container before filing a defect. Keep the expected price unchanged.

## Documentation

https://github.com/ParthibanRajasekaran/text-from-image/tree/main/packages/rendercheck
