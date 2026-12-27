# RenderCheck

[![Quality](https://github.com/ParthibanRajasekaran/rendercheck/actions/workflows/quality.yml/badge.svg?branch=main)](https://github.com/ParthibanRajasekaran/rendercheck/actions/workflows/quality.yml)
[![npm](https://img.shields.io/npm/v/@rendercheck/sdk)](https://www.npmjs.com/package/@rendercheck/sdk)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

**Assert the text users actually see, not just what is in the DOM.** RenderCheck takes a screenshot in your
Playwright or Cypress test, reads it with OCR on your machine, and fails the test when the rendered text is
wrong, too faint to read, or missing. No API key, no upload, no network calls.

```
Expected to find text "[Total: $14.00]" but OCR read "[Total: €14.00]" (Confidence: 96%)
  Diff: Total: [$]14.00  →  Total: [€]14.00
```

```bash
npm install --save-dev @rendercheck/sdk
```

## Quickstart

```ts
import { test } from '@playwright/test';
import { expect } from '@rendercheck/sdk/playwright';

test('checkout shows the right total', async ({ page }) => {
  await page.goto('/checkout');
  await expect(page).toShowText('Total: $14.00');
});
```

Cypress, the CLI, the MCP server and every option are documented in the [package README](./packages/rendercheck/README.md)
and at [getrendercheck.com/developers](https://getrendercheck.com/developers).

## Image provenance reader

The same package reads the provenance metadata an image file already carries: C2PA manifests, XMP and IPTC
`DigitalSourceType`, and the text chunks Stable Diffusion front ends write into PNG files. It runs offline, reads
metadata only, and never says an image is "not AI". Metadata is unsigned and can be added or stripped by anyone, so
every report states `conclusive: false`.

```bash
npx @rendercheck/sdk provenance photo.png
```

```
outcome: ai_claim_in_metadata
summary: File metadata claims AI involvement. This claim is unsigned and can be added to any image by anyone.
conclusive: false
signals:
  - type png-text, ai claim, strength unsigned, kind generator_chunk
```

`provenance diff original.png processed.png` tells you whether a claim survived a resize or re-encode: the headline
is `survived`, `changed`, `lost` or `nothing_to_preserve`. The JSON output has published
[JSON Schemas](./packages/rendercheck/schemas) so you can validate it in your own pipeline. Output shown here (trimmed) was
produced by running the commands on a test image.

## What is in this repository

| Path | What it is |
| --- | --- |
| [`packages/rendercheck`](./packages/rendercheck) | The SDK, CLI and MCP server published as `@rendercheck/sdk`. |
| `components/`, `pages/`, `src/` | The website at [getrendercheck.com](https://getrendercheck.com) and the browser OCR tool. |
| [`openspec/`](./openspec) | Specs and change proposals. Behaviour changes start here. |
| [`specs/`](./specs) | Product contracts and schemas the site is checked against in CI. |
| [`skills/`](./skills) | An agent skill that verifies screenshot text. |
| [`docs/`](./docs/README.md) | Architecture, operations and release notes. |

## Free browser tool

The site also hosts a free image-to-text tool that runs in your browser with Tesseract.js (WebAssembly). Images stay
on your device. [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) maps each privacy claim to the code and test that back it.

## Status

Developer beta. The Cypress example suite has passed on Cypress 13 and 16.7.0 (Electron, Linux). Other versions and
browsers have not been verified. The package follows semver, with the 0.x caveat described in
[STABILITY.md](./packages/rendercheck/STABILITY.md).

> **Repository moved:** RenderCheck was previously hosted at `ParthibanRajasekaran/text-from-image`. GitHub redirects
> repository links, but GitHub Actions callers must change their `uses:` reference to
> `ParthibanRajasekaran/rendercheck/packages/rendercheck/action@<ref>`. The npm package is still `@rendercheck/sdk`.

## Contributing

Start with [CONTRIBUTING.md](./CONTRIBUTING.md), which has a first pull request path that takes about 15 minutes.
Look for issues labelled [`good first issue`](https://github.com/ParthibanRajasekaran/rendercheck/labels/good%20first%20issue)
or [`help wanted`](https://github.com/ParthibanRajasekaran/rendercheck/labels/help%20wanted). See the
[roadmap](./ROADMAP.md) for direction and [GOVERNANCE.md](./GOVERNANCE.md) for how decisions are made.

Security reports: see [SECURITY.md](./SECURITY.md). Conduct: [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).

## License

[MIT](./LICENSE)
