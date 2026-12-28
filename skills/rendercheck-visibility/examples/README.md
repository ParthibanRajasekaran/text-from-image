# One price, two screenshots

Run verify on each existing PNG with the same expected string, `Total: $14.00`. The complete image should pass and the cropped image should fail. Both fixtures are synthetic.

## Reproduce the overflow

Open [price.html](price.html) locally. Each span contains all 13 characters. The second span is only `12ch` wide and hides the overflow. Check the DOM text first, then capture the two boxes separately so OCR cannot read the other price.

From the repository root with the locked dependencies and Playwright Chromium installed, run this in a POSIX shell. It writes fresh images under `test-results/` and leaves the original PNGs alone.

```sh
node --input-type=module <<'JS'
import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 800, height: 480 }, deviceScaleFactor: 1, locale: 'en-US'
  })
  await page.goto(pathToFileURL('skills/rendercheck-visibility/examples/price.html').href)
  console.log('Chromium', browser.version())
  for (const id of ['full', 'clipped']) {
    const box = page.locator('#' + id)
    const price = box.locator('span')
    assert.equal(await price.textContent(), 'Total: $14.00')
    assert.equal(await price.evaluate(el => el.scrollWidth > el.clientWidth), id === 'clipped')
    await box.screenshot({ path: 'test-results/price-' + id + '.png' })
  }
} finally {
  await browser.close()
}
JS
```

Use the same literal expectation for both images.

```sh
npx --yes @rendercheck/sdk@0.8.0 verify test-results/price-full.png --expect 'Total: $14.00' --min-contrast 4.5 --json
npx --yes @rendercheck/sdk@0.8.0 verify test-results/price-clipped.png --expect 'Total: $14.00' --min-contrast 4.5 --json
```

## Observed on the HTML fixture

Chromium 161.0.8219.4 (Playwright 1.66.1), macOS 26.5.1 arm64, en-US, 800 × 480 CSS pixels, scale 1. Both crops were 361 × 108 pixels with black 40px monospace text, 60px line height and 24px white padding.

| Box | Expected | OCR read | Confidence | Exit |
| --- | --- | --- | --- | --- |
| Full | `Total: $14.00` | `Total: $14.00` | 96% | 0 |
| Clipped | `Total: $14.00` | `Total: $14.0` | 95% | 1 (`NOT_FOUND`) |

SDK 0.8.0 and 0.9.1 gave the same readings here. The system monospace font can vary. If your result differs, inspect each crop and record the actual reading, browser and font. Exit 2 means the command could not run.
