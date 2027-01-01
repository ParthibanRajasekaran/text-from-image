# RenderCheck

Assert what users actually **see**, not just what is in the DOM. RenderCheck takes a screenshot, reads
it with OCR **on your machine**, and fails your Playwright or Cypress test with a clear message when the
rendered text is wrong, too faint to read, or not there at all.

> **Renamed.** Up to 0.4.1 this package was published as `@freetextfromimage/rendercheck`. From 0.5.0 it is
> `@rendercheck/sdk`; the API is unchanged. See the [CHANGELOG](CHANGELOG.md) for migration steps.

- **Local only.** OCR runs in-process (Tesseract.js, WebAssembly). No API key, no upload, no network
  calls. The English language data ships in the package.
- **Catches what DOM tests cannot:** a `€` where a `$` should be, text covered by another element,
  low-contrast text, text the DOM has but the screen does not show.
- **Plays well with CI.** No native modules (pure-JS PNG/JPEG decoding), no browser-side code.

```
Expected to find text "[Total: $14.00]" but OCR read "[Total: €14.00]" (Confidence: 96%)
  Diff: Total: [$]14.00  →  Total: [€]14.00
```

## Install

```bash
npm install --save-dev @rendercheck/sdk
```

Requires Node 18+, and `@playwright/test` (≥ 1.40) or `cypress` (≥ 12).

## Playwright

```ts
import { test } from '@playwright/test';
import { expect } from '@rendercheck/sdk/playwright'; // Playwright's expect + toShowText

test('checkout shows the right total', async ({ page }) => {
  await page.goto('/checkout');

  await expect(page).toShowText('Total: $14.00', {
    minConfidence: 85,      // OCR confidence of the matched words (default 80)
    minContrastRatio: 4.5,  // WCAG contrast of the matched words (off unless set)
  });

  // One element: also compared with its DOM text (innerText).
  await expect(page.locator('#total')).toShowText('Total: $14.00');

  // Only part of the screenshot (CSS pixels from its top-left corner).
  await expect(page).toShowText('Pay now', { region: { x: 120, y: 340, width: 200, height: 40 } });

  await expect(page).not.toShowText('Total: €14.00');
});
```

Like Playwright's own assertions, `toShowText` retries until it passes or `timeout` (default 5000 ms) runs out.
Already using `expect.extend`? Import `toShowText` from the same path and add it yourself.

### Prices and dates in the right locale

```ts
await expect(page).toShowCurrency(1234.5, { currency: 'EUR', locale: 'de-DE' }); // expects "1.234,50 €"
await expect(page).toShowDate('2026-03-04', { locale: 'en-GB' });               // expects "04/03/2026"
await expect(page).toShowDate('2026-03-04', { locale: 'en-GB', format: { day: 'numeric', month: 'long', year: 'numeric' } });
```

The expected text comes from `Intl`, so each locale's separators, symbol position and date order are
applied for you. When the screen shows something else, the failure says what it is:
`The screen shows USD ($14.00), not GBP (£14.00).` or
`The date is formatted for en-US (03/04/2026), but en-GB should show 04/03/2026.`
Dates use UTC unless you pass `dateTimeZone`, so they are the same on every CI machine.

Cypress has the same checks: `cy.matchCurrency(1234.5, { currency: 'EUR', locale: 'de-DE' })` and
`cy.matchDate('2026-03-04', { locale: 'en-GB' })`. In other tools, `expectedCurrency` and `expectedDate`
(from the package root) give you the text to pass to `toShowText`.

**Right-to-left and other scripts.** Direction marks and non-breaking spaces are ignored in every
comparison, so Intl output and DOM text match what OCR reads. Only English OCR data ships with the package.
For Arabic, Hebrew, Japanese and the like, download the `.traineddata` file and set `langPath`; the language
is then picked from the locale (`ar-EG` uses `ara`), or set `lang` yourself. Arabic locales use Arabic-Indic
digits, so a page that shows `14.00` where `١٤٫٠٠` belongs fails, which is usually what you want.


## Cypress

```ts
// cypress.config.ts
import { defineConfig } from 'cypress';
import { registerRenderCheck } from '@rendercheck/sdk/cypress/plugin';

export default defineConfig({
  e2e: { setupNodeEvents(on) { registerRenderCheck(on); } },
});

// cypress/support/e2e.ts
import '@rendercheck/sdk/cypress';

// in a test
cy.visit('/checkout');
cy.matchText('Total: $14.00', { minConfidence: 85, minContrastRatio: 4.5 });
cy.get('#total').matchText('Total: $14.00');
cy.get('#total').matchText('Total: $14.00', { timeout: 8000, interval: 500 });
```

> Tested on Cypress 13 and 16.7.0 (Electron, Linux): `examples/cypress` runs 5 specs against the mock
> checkout page, including the failing cases. Other Cypress versions and browsers are untested.
> Run it with `npm run build && npx cypress@16.7.0 run --project examples/cypress --browser electron`.
> CI also retains the Cypress 13 example suite and checks the published entry points from a packed SDK with strict TypeScript and Cypress 13 and 16.7.0 types.

**Retries.** `matchText`, `matchCurrency` and `matchDate` use a RenderCheck retry window (`timeout`, default 5000 ms) and pause (`interval`, default 250 ms). Set `timeout: 0` for one attempt. The window is independent of Cypress's `defaultCommandTimeout`: a screenshot, OCR task or final pause can make the total duration longer than the configured window. Element assertions read DOM text again on each retry.

**Screenshot artifacts.** Each attempt uses Cypress's `cy.screenshot('rendercheck', { overwrite: true })` to save a PNG and passes its bytes to local OCR. With the default screenshot folder, the path is typically `cypress/screenshots/<spec>/rendercheck.png`. Retries and subsequent assertions in the same spec overwrite that screenshot. Cypress controls the actual path with its `screenshotsFolder` and normal asset handling settings. These are ordinary Cypress screenshots, separate from optional RenderCheck failure reports. Cypress Cloud can upload the screenshots when a run is recorded, even if the assertion passes. RenderCheck itself does not send them to a server. Use synthetic or appropriately redacted test data, and review your project's [Cypress screenshot settings](https://docs.cypress.io/api/commands/screenshot) and [Cloud recording controls](https://docs.cypress.io/cloud/faq) before recording sensitive workflows.

## Command line and AI agents

Check a screenshot from a terminal, a script or an AI coding agent. Same local, offline OCR. See [CLI.md](CLI.md) for the full command, flag, exit-code, and environment-variable reference.

```bash
npx @rendercheck/sdk verify screenshot.png --expect "Total: $14.00" --min-contrast 4.5
npx @rendercheck/sdk read screenshot.png --json
```

Exit code `0` means pass, `1` the assertion failed, `2` an error. An error is a file that is empty, damaged, not a PNG or JPEG or not a regular file, an option that is not a number in range (`--min-confidence` 0 to 100, `--min-contrast` 1 to 21), or a `--region` that lies outside the image. These never end in a stack trace, and the MCP server returns an error result and keeps running. `--json` prints `{ pass, failure, read, confidence, box, message }`.

### MCP server

`rendercheck mcp` is a [Model Context Protocol](https://modelcontextprotocol.io) server over stdio with four tools:
`verify_text` (is this text really visible, legible and readable?), `read_text` (what does a user see?),
`check_provenance` (what does an image's own metadata claim? see [Image provenance](#image-provenance-metadata-only)) and
`compare_provenance` (does the processed copy still make the original's claim? see [Did the claim survive?](#did-the-claim-survive-provenance-diff)).

See the [MCP tool reference](MCP.md) for inputs, defaults, example arguments and error handling.

```json
{
  "mcpServers": {
    "rendercheck": { "command": "npx", "args": ["-y", "@rendercheck/sdk", "mcp"] }
  }
}
```

Claude Code: `claude mcp add rendercheck -- npx -y @rendercheck/sdk mcp`.

Set up every agent in a repo in one step:

```bash
npx @rendercheck/sdk init            # Claude Code, Codex/AGENTS.md, Cursor, Copilot
npx @rendercheck/sdk init --agents claude,cursor --dry-run
```

It adds a short instruction ("after changing UI, verify the pixels with `verify_text`") and the MCP server entry. Re-running
is safe: only the marked RenderCheck block is updated.

Runs are counted in `~/.rendercheck/usage.jsonl` on your machine only, so `rendercheck stats` can show them to you.
Screenshot text is never recorded and nothing is sent anywhere. Set `RENDERCHECK_NO_USAGE_LOG=1` to turn it off.

## Image provenance (metadata only)

`rendercheck provenance <image>` and the MCP tool `check_provenance` read the provenance metadata an image file
already carries and report what that metadata claims. They never look at pixels, never use the network and never
guess. A file with no metadata is not evidence of anything, so there is no "is this AI" answer, only what the file
says about itself.

```bash
rendercheck provenance photo.png          # readable report
rendercheck provenance photo.png --json   # the same report as one JSON object
rendercheck provenance photo.png --fail-on ai-claim   # exit 1 only when the file claims AI involvement
rendercheck provenance photo.png --quiet  # leave out the exit-code reminder on standard error
```

**What it reads (PNG and JPEG, decided from the file content, not the name):**

- an embedded C2PA manifest (JPEG `APP11`, PNG `caBX`), for the source type of every action and action template
- an XMP `DigitalSourceType` (JPEG `APP1`, PNG `iTXt`), and a reference to a remote manifest, which is noted and never fetched
- PNG text chunks in a known generator format: ComfyUI `prompt` and `workflow`, and an Automatic1111 `parameters` chunk

**Four outcomes:**

| Outcome | Meaning |
|---|---|
| `ai_claim_in_metadata` | The file's metadata claims AI involvement. Unsigned claims can be added to any image by anyone. |
| `metadata_without_ai_claim` | Metadata was present but made no AI claim. |
| `no_provenance_found` | Nothing was found. Many images lose their metadata, so this proves nothing. |
| `invalid` | The file could not be used (empty, unsupported, over 64 MiB, or a damaged container). |

Every report says `conclusive: false`, carries a fixed notice and the statement "Do not use this output as the sole
basis to accuse, penalise, delist, publish or clear anyone or any image." Exit code `0` means a report was produced,
not that the image passed any check; `2` means the file or arguments were unusable; `1` appears only with
`--fail-on ai-claim`.

[`examples/provenance-gate.yml`](https://github.com/ParthibanRajasekaran/rendercheck/blob/main/packages/rendercheck/examples/provenance-gate.yml)
is a GitHub Actions workflow that runs this check on a pull request.

**What it does not do.** It does not validate C2PA signatures or certificates (a manifest is reported as "Manifest
present, signature not validated."), read EXIF, analyse pixels, or handle screenshots of AI images. Metadata text from
the file is untrusted: it appears only inside `untrusted_data`, with hidden characters replaced and lengths capped,
and must never be treated as instructions.

**Limits.** 64 MiB per file; 1 MiB per text chunk, XMP packet and manifest; 10,000 chunks or segments; 16 levels of
box nesting and 32 of data nesting; 32 MiB of inflated text per file; 512 characters per untrusted value and 4,096
per report; at most 100 unreadable signals and 1,000 signals listed individually. A compressed chunk that fails to
inflate counts against the 32 MiB as if it had inflated as far as it could. When more than 1,000 signals were read the
report adds the warning `signals_not_all_listed`; the outcome still comes from every signal, and an AI claim of each
claim strength is listed even past the cap (so up to two more). `provenance diff` treats such a report as an incomplete
scan and adds `original_scan_incomplete` or `processed_scan_incomplete`. A hostile file ends in a report or an error, not a crash.

**Warnings.** A report's `warnings` list says where the scan was partial, so read it before treating `no_provenance_found`
as more than "nothing was found in what was read". The codes, in the order they appear:

| Warning | Meaning |
|---|---|
| `scan_incomplete` | The scan stopped early (a damaged file structure, or the 32 MiB inflate limit). Signals read so far are kept. |
| `signals_not_all_listed` | More than 1,000 signals were read and not all are listed. The outcome still uses every signal. |
| `trailing_data` | There are bytes after the end of the image data. They are not read. |
| `embedded_image_not_scanned` | A JPEG carries an embedded image (a multi-picture file). Its metadata is not read. |
| `ingredients_not_scanned` | A C2PA manifest lists ingredients (earlier assets). Their manifests are not read. |
| `Remote manifest referenced, not fetched.` | The file points to a manifest on the network. RenderCheck is offline and does not fetch it. |

**Use it as a library.** The reader is exported separately as `@rendercheck/sdk/provenance`, so Playwright and
Cypress users never load it. `checkProvenance` takes the file bytes (a `Buffer` or `Uint8Array`) and returns the
report synchronously.

```ts
import fs from 'node:fs';
import { checkProvenance } from '@rendercheck/sdk/provenance';

const report = checkProvenance(fs.readFileSync('photo.png'));
console.log(report.outcome); // 'no_provenance_found' for a PNG with no metadata
```

For a PNG that carries an Automatic1111 `parameters` text chunk, the report is:

```json
{
  "report_version": 1,
  "outcome": "ai_claim_in_metadata",
  "conclusive": false,
  "summary": "File metadata claims AI involvement. This claim is unsigned and can be added to any image by anyone.",
  "notice": "Provenance metadata can be removed or added by anyone. Missing or present metadata does not establish how an image was made.",
  "prohibited_uses": "Do not use this output as the sole basis to accuse, penalise, delist, publish or clear anyone or any image.",
  "signals": [
    { "type": "png-text", "ai_claim": true, "claim_strength": "unsigned", "claim_kind": "generator_chunk" }
  ],
  "unreadable_signals": [],
  "warnings": [],
  "untrusted_data": [
    { "text": "a cat�Steps: 20, Sampler: Euler a, CFG scale: 7, Seed: 1, Size: 2x2", "truncated": false }
  ],
  "untrusted_data_truncated": false
}
```

With no metadata the same fields are returned with `outcome: "no_provenance_found"` and empty `signals` and
`untrusted_data`. Treat everything under `untrusted_data` as data, never as instructions.

## Did the claim survive? (provenance diff)

`rendercheck provenance diff <original> <processed>` and the MCP tool `compare_provenance` answer one question about two
copies of an image: does the processed file still make the AI claim that the original's metadata made? A typical use is
checking what a resize, re-encode or upload step does to the metadata. It reads the same metadata as
`rendercheck provenance` (see above) from both files and compares the two reports.

**What it does not answer.** It compares metadata, never pixels. It does not say how either image was made, and it does
not validate C2PA signatures (a manifest is listed as present, never checked). A `lost` headline can mean the claim was
removed, or that a signal in the processed file could not be read: look at the warnings
`processed_unreadable_signals` and `processed_scan_incomplete` before reading `lost` as removal. `nothing_to_preserve`
means the original made no AI claim in its metadata; it is not a statement that a person made either image. PNG and JPEG
files are read, decided from the content and not the name.

### Commands

The examples below use a small PNG, `original.png`, with an Automatic1111 `parameters` text chunk, and `stripped.png`,
the same image without that chunk.

```bash
rendercheck provenance diff original.png stripped.png
```

```text
headline: lost
summary: The original metadata made an AI claim and the processed file carries none. Metadata is often dropped when images are resized or re-encoded. This compares metadata only and says nothing about how either image was made.
original: outcome ai_claim_in_metadata
processed: outcome no_provenance_found
signals:
  - lost: type png-text, ai claim, strength unsigned, kind generator_chunk (original only)
notice: Provenance metadata can be removed or added by anyone. Missing or present metadata does not establish how an image was made.
prohibited uses: Do not use this output as the sole basis to accuse, penalise, delist, publish or clear anyone or any image.
conclusive: false
Exit code 0 means a report was produced, not that the image passed any check.
```

The last line goes to standard error and is hidden by `--quiet` or `--json`. The exit code of that run is `0`.

```bash
rendercheck provenance diff original.png stripped.png --json
```

```json
{
  "report_type": "provenance_comparison",
  "report_version": 1,
  "headline": "lost",
  "conclusive": false,
  "summary": "The original metadata made an AI claim and the processed file carries none. Metadata is often dropped when images are resized or re-encoded. This compares metadata only and says nothing about how either image was made.",
  "notice": "Provenance metadata can be removed or added by anyone. Missing or present metadata does not establish how an image was made.",
  "prohibited_uses": "Do not use this output as the sole basis to accuse, penalise, delist, publish or clear anyone or any image.",
  "original": {
    "outcome": "ai_claim_in_metadata"
  },
  "processed": {
    "outcome": "no_provenance_found"
  },
  "signals": [
    {
      "change": "lost",
      "type": "png-text",
      "original": {
        "ai_claim": true,
        "claim_kind": "generator_chunk",
        "claim_strength": "unsigned"
      }
    }
  ],
  "warnings": []
}
```

Standard output holds the JSON object and nothing else. A signal entry carries closed-set values (`type`,
`claim_kind`, `claim_strength`, a boolean) and never text copied from the file.

**Four headlines**, decided in this order:

| Headline | Meaning |
|---|---|
| `nothing_to_preserve` | The original's metadata made no AI claim. Nothing was compared against. |
| `lost` | The original made an AI claim and the processed file makes none. |
| `survived` | Every AI claim of the original is still present, with the same kind and strength. |
| `changed` | The processed file has an AI claim, but not every original claim is kept in the same way. |

**Four changes per signal:** `kept` (agrees on every compared field), `changed` (same type, a different `claim_kind`,
`claim_strength` or `ai_claim`, named in `differs`), `lost` (in the original, no partner in the processed file) and
`added` (in the processed file, no partner in the original). Running the same command with the two files swapped gives
`nothing_to_preserve` with an `added` signal: the headline is about what the original file claimed.

### Gates and exit codes

Without a gate the command does not fail because of what it found.

```bash
rendercheck provenance diff original.png stripped.png --fail-on lost      # exit 1
rendercheck provenance diff original.png original.png --fail-on lost      # exit 0 (survived)
rendercheck provenance diff original.png stripped.png --fail-on changed   # exit 1
rendercheck provenance diff original.png original.png --fail-on changed   # exit 0 (survived)
```

`--fail-on lost` exits `1` on a `lost` headline. `--fail-on changed` exits `1` on `lost` or `changed`. Any other value
is an error.

| Exit code | Meaning |
|---|---|
| `0` | A report was produced. This does not mean anything passed. |
| `1` | A `--fail-on` gate was met. Without a gate the command does not exit `1`. |
| `2` | An input was unusable (missing, empty, not a PNG or JPEG, over 64 MiB, a file against a directory), the arguments were wrong, or the tool failed. |

```text
$ rendercheck provenance diff original.png nothere.png
rendercheck: unusable input: processed: cannot read file: ENOENT        (exit 2)
$ rendercheck provenance diff original.png stripped.png --fail-on bogus
rendercheck: unknown --fail-on value "bogus" for provenance diff. Accepted values: lost, changed        (exit 2)
```

### Folder mode

Give two directories instead of two files. The two sides are paired by exact relative path, so `a/x.png` in the original
is compared with `a/x.png` in the processed directory.

```bash
rendercheck provenance diff orig proc
```

```text
folder comparison
summary: Each pair of files was compared on metadata only. A lost headline can mean that the metadata was dropped when the image was resized or re-encoded. Files without a partner were not compared. This says nothing about how any image was made.
counts: survived 1, changed 0, lost 1, nothing_to_preserve 1, unusable 1, only_in_original 1, only_in_processed 1, skipped 0
pairs:
  - "a.png": lost
  - "b.png": survived
  - "d.png": unusable (processed: unsupported format: only PNG and JPEG files are read)
  - "sub/c.png": nothing_to_preserve
only in original:
  - "e.png"
only in processed:
  - "e.jpg"
notice: Provenance metadata can be removed or added by anyone. Missing or present metadata does not establish how an image was made.
prohibited uses: Do not use this output as the sole basis to accuse, penalise, delist, publish or clear anyone or any image.
conclusive: false
```

With `--json` the report has `report_type: "provenance_folder_comparison"`, a `summary_counts` object with the same eight
counts, a `pairs` array (`path`, `headline`, `warnings` when the pair has any, such as `original_scan_incomplete`, and for an
unusable pair the `side` and `reason`), and the
`only_in_original` and `only_in_processed` lists. In the run above, `--fail-on lost` and `--fail-on changed` both exit
`1` because `a.png` is `lost`.

- **Pairing limit.** A pipeline that changes the extension or renames files shows both files as unpaired: above,
  `e.png` and `e.jpg` are listed once on each side and are not compared with each other.
- **Unusable pairs never meet a gate.** An unreadable or unsupported file is counted as `unusable`, named in the report,
  and noted on standard error unless `--quiet` is set. A folder whose pairs are all unusable exits `0` even with
  `--fail-on lost`. Check `summary_counts.unusable` when you rely on a gate.
- **Limits.** Up to 10,000 image files and 32 levels of subdirectories on each side. Past a limit the command exits
  `2` before reading any file. Symbolic links are not followed and are counted as `skipped`, as is any file that is
  not a PNG or JPEG by name.

### MCP tool

`compare_provenance` takes one pair of images. For each side give one of a path or base64 content: `original_path` or
`original_base64`, and `processed_path` or `processed_base64`. Paths and base64 can be mixed. Directories are not
accepted, so there is no folder mode over MCP. It returns the same comparison report as `--json`, as structured content.

The call ends with an error, and no report, when an argument is missing or given twice, when a file cannot be read or
the input is refused, or when a side is unusable. The error names the side:

```json
{ "error": "The processed image is unusable: unsupported format: only PNG and JPEG files are read" }
```

### Limits

- Metadata only: pixels are never looked at.
- Signatures are not validated, so every claim is either `unsigned` or `c2pa_not_validated`.
- PNG and JPEG only. Other formats are unusable.
- Signals are matched by type and then compared on `ai_claim`, `claim_kind` and `claim_strength`. Other differences
  between two files, such as the generator settings in a text chunk, are not compared.
- A `lost` headline can come from a metadata signal that could not be read; the warnings say when that may apply.
- Every report says `conclusive: false`. Do not use it as the sole basis to accuse, penalise, delist, publish or clear
  anyone or any image.

### JSON Schemas and stability

The JSON of the provenance report, the comparison and the folder comparison is described by three JSON Schema files
(draft 2020-12): `provenance-report.v1.schema.json`, `provenance-comparison.v1.schema.json` and
`provenance-folder-comparison.v1.schema.json`. They ship in this package, import as
`@rendercheck/sdk/schemas/<file name>`, and are served from `https://getrendercheck.com/schemas/`. The schemas allow
fields they do not declare, so a later release can add an optional field without breaking a validator.

[STABILITY.md](https://github.com/ParthibanRajasekaran/text-from-image/blob/main/packages/rendercheck/STABILITY.md) lists what is stable (JSON field names and enum values, exit codes, CLI flags, MCP tool
names, library exports), what is not (text output and the wording of `summary`, `notice` and `prohibited_uses`), and how
a removal is announced.

## Core

```ts
import { verifyText } from '@rendercheck/sdk/core';

const report = await verifyText({
  image: fs.readFileSync('screenshot.png'), // PNG or JPEG
  expected: 'Total: $14.00',
  options: { minContrastRatio: 4.5 },
});
if (!report.pass) console.error(report.message);
```

`recognize(image, { region })` gives the raw OCR result (`words`, `lines`, boxes in image pixels), and
`analyzeWordContrast` the WCAG contrast math, if you want to build your own assertions.

## Options

| Option | Default | |
| --- | --- | --- |
| `region` | whole screenshot | `{ x, y, width, height }` in screenshot pixels |
| `minConfidence` | `80` | minimum OCR confidence (0-100) of the matched words |
| `minContrastRatio` | off | minimum WCAG contrast ratio, e.g. `4.5` (normal text) or `3` (large text) |
| `exact` | `false` | the region's text must equal the expected text, not just contain it |
| `ignoreCase` | `false` | `PAY NOW` is not `Pay now` unless you say so |
| `dom` | `true` | with a Locator, compare with the element's DOM text too |
| `timeout` / `interval` | `5000` / `250` | Playwright and Cypress: retry window and pause between attempts (ms); `timeout: 0` means one attempt |
| `fullPage` | `false` | Playwright: capture the whole scrollable page |
| `lang` / `langPath` | `eng` / bundled | other Tesseract languages: point `langPath` at the folder with `<lang>.traineddata.gz` |

## Pull request annotations (GitHub Actions)

When an assertion fails, RenderCheck can leave a record for CI: a JSON file and a copy of the screenshot with
the failing text outlined in red. The GitHub Action in [`action/`](./action) turns those into pull request
annotations on the failing test line ("Expected `Total: $14.00`, OCR read `Total: €14.00`, failing region
x=140, y=244, 219×24 px"), a job summary table, and a downloadable report with the outlined screenshots.

```yaml
env:
  RENDERCHECK_REPORT_DIR: rendercheck-report      # on GitHub Actions this is already the default
steps:
  - run: npx playwright test                       # or cypress run
  - uses: ParthibanRajasekaran/rendercheck/packages/rendercheck/action@<ref>
    if: always()
```

Replace `<ref>` with a release tag such as `rendercheck-v0.9.2` (every SDK release is tagged `rendercheck-vX.Y.Z`) or a full commit SHA. There is no moving `v1` tag, and a branch name is not a version.

Records are off outside GitHub Actions unless you set `RENDERCHECK_REPORT_DIR` (set it to an empty string to
switch them off there). A failure is recorded once, after the last retry, and a retry that passes removes it.
GitHub annotations attach to source lines, not screen coordinates, so the region is written in the message and
drawn on the screenshot. Everything stays in your workflow: no service, no token, no network call.

## What it can and cannot do

- **OCR is not perfect.** It can misread `l`/`I`/`1` and `O`/`0`, and it can skip text. Light text on a
  coloured background is often missed on a busy page: scope the assertion to the element
  (`page.locator('#pay')`) or a `region`. Very faint text, which is exactly what a contrast check
  looks for, may not be read at all. Then the assertion still fails, reported as "in the DOM but not
  visible in the rendered pixels".
- **Text inside shapes on a canvas or diagram.** On a whole image, a circle, box or arrow line around a label can
  stop OCR from reading it, and two labels on one row can be read as a single line. In one public diagram
  (six labels), every whole-image check missed all three labels drawn inside circles, while a `region` that hugs
  the text found all six. Page segmentation modes, upscaling, thresholding and tiling did not help in that test.
  Give the assertion a `region` that sits close to the text, within about 15 pixels, and leaves the outline out:
  with 10 to 20 pixels of margin the label was still read, with 30 it was not. This is one image and one
  engine, so treat it as guidance and not a guarantee.
- **Contrast is measured on pixels** (text colour vs the colour around it, by k-means), not from CSS.
  Gradients, images behind text and anti-aliasing make it an estimate, and the estimate is low: small or
  thin text can measure well below its CSS colours: in our tests a very thin (weight 100) dark grey on white
  read about 3.3 to 3.5:1 at device scale 1, against a CSS contrast above 12:1, and about 10:1 at scale 2.
  Light grey text is not helped by scale. The measured ratio was never above the CSS ratio, so the check can
  fail text that is fine and is not expected to pass text that is hard to read. Render at a device scale factor
  of 2 for thin fonts, or lower `minContrastRatio`.
- **Numbers are matched whole.** A match is by substring, except that it cannot be a piece of a longer
  number: a digit, a decimal or thousands separator followed by a digit, or the minus sign of a negative
  number next to it makes it a different number. `$14.00` is not found in `$14.001`, `1.234,50 €` not in
  `11.234,50 €`, `14.00` not in `-14.00`, `234.50` not in `1,234.50`, and `$14` not in `$14.99`, `$14,000` or
  `$14.00`. So write the amount you expect in full. `Total: $14.00` is found in `Total: $14.00 USD`, and the
  comparison with the DOM text stays a plain substring test. Recognised as part of a number: digits of any
  script, the full stop, comma and apostrophe as separators, the Arabic separators, and a hyphen-minus,
  Unicode minus or en dash that is not joining two things (so `-$14.00` is negative and `2026-03-04` is not).
  Not recognised: a space as a thousands separator (`1 234,50`), a trailing minus (`14.00-`), parentheses
  around a negative amount, and a footnote mark that OCR reads as a digit (`$14.00` followed by a raised `2`
  reads as `$14.002`): scope the assertion to the element that holds the number.
- **Confidence and contrast are taken from the matched words**, not from the whole line, so an icon or a word
  in another script on the same line does not change them.
- **Some currency signs are not read.** The English OCR data does not contain every sign (for example the
  rupee and the won signs). For those, assert with the ISO code: `display: 'code'`.
- It verifies **visible text**. It does not check layout, spacing or colour beyond contrast; use it with
  visual-regression tooling, not instead of it.
- English only out of the box.

## Network

No code in this package makes a network request. Tesseract's own cache is switched off, so nothing is
written to your project either. (Failure records are the one exception, and only when you turn them on: see above.) To check it yourself on Linux: `npm run test:offline` runs the tests in a
network-less namespace (`unshare -rn`).

## Example

`examples/playwright/` is a Playwright suite against a mock checkout page (a local HTML file), including
the failing cases: wrong currency, low contrast, text covered by another element.

```bash
npx playwright install chromium   # once
npm run test:example
```

[`examples/github-actions.yml`](examples/github-actions.yml) shows it in CI.

## License

MIT

## Links

- Documentation: https://getrendercheck.com/developers
- How it stays local (architecture and threat model): https://getrendercheck.com/security
- Issues and feature requests: https://github.com/ParthibanRajasekaran/rendercheck/issues
- Security reports: see [SECURITY.md](https://github.com/ParthibanRajasekaran/rendercheck/blob/main/SECURITY.md)
