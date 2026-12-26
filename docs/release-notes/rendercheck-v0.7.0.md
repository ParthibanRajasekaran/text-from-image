# rendercheck v0.7.0

Package: `@rendercheck/sdk`. Released 2026-12-25.
This release adds an image provenance reader: it reports what an image's own metadata claims about how it was made. The Playwright, Cypress, `verify` and `read` APIs are unchanged.

## Added

- **Command line.** `rendercheck provenance <image>` prints a report; `--json` prints it as one JSON object, `--quiet` leaves out the exit-code reminder on standard error and `--fail-on ai-claim` exits 1 only when the file claims AI involvement. Without that flag, exit 0 means a report was produced, not that the image passed any check, and 2 means the file or arguments were unusable.
- **MCP tool.** `check_provenance` is the third tool of `rendercheck mcp`, next to `verify_text` and `read_text`.
- **Library export.** `import { checkProvenance } from '@rendercheck/sdk/provenance'` takes the file bytes and returns the report. It is separate from `@rendercheck/sdk/core`, so Playwright and Cypress users never load it.
- **What it reads.** PNG and JPEG, decided from the file content. C2PA manifests (the source type of each action), XMP `DigitalSourceType`, and ComfyUI and Automatic1111 PNG text chunks. A reference to a remote manifest is noted and never fetched.
- **Four outcomes.** `ai_claim_in_metadata`, `metadata_without_ai_claim`, `no_provenance_found` and `invalid`. Every report says `conclusive: false`.

## Limits

- Metadata only. It does not look at pixels, validate C2PA signatures or certificates (a manifest is reported as "Manifest present, signature not validated."), or read EXIF.
- A file with no metadata is reported as `no_provenance_found`, never as "not AI". Metadata can be added to or removed from any image by anyone.
- Offline, and bounded on hostile files: 64 MiB per file, 1 MiB per text chunk, XMP packet and manifest, 10,000 chunks, 32 MiB of inflated text. Metadata text is untrusted and appears only under `untrusted_data`, with hidden characters replaced and lengths capped.

## Install

```
npm install --save-dev @rendercheck/sdk
```

```
npx @rendercheck/sdk provenance photo.png --json
```

## Notes

- Everything runs locally and offline. The SDK makes no network requests.
- The repository's `benchmarks/` folder (not published) compares a naive DOM assertion with `verifyText` on a small self-made set of fixtures.
- This is a developer beta.
