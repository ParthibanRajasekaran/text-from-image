# ADR 0002: Read provenance metadata only

## Status
Accepted

## Context
RenderCheck can report whether an image file carries a claim of AI involvement. There are two broad ways to do that: read the metadata the file already carries, or run a model that guesses from pixels. Metadata is unsigned in the formats we read and can be added or stripped by anyone. Pixel classifiers are not reliable across new generators, resizing and re-encoding, and a wrong answer can be used to accuse a person.

## Decision
- The provenance reader reads metadata only: C2PA manifests (read, not signature-validated), XMP and IPTC `DigitalSourceType`, and the text chunks that Stable Diffusion front ends write into PNG files.
- There is no ML classifier and no analysis of pixels.
- Screenshots are out of scope. They lose provenance metadata, so the tool makes no statement about them.
- Everything runs offline. There are no uploads, no remote manifest or trust list fetching and no telemetry.
- A report has one of four outcomes: `ai_claim_in_metadata`, `metadata_without_ai_claim`, `no_provenance_found` or `invalid`. The tool never says an image is "not AI", "real" or "authentic", and every report states `conclusive: false`.
- The CLI exits 0 for any report, 2 for an invalid file or a tool error, and 1 only when the caller opts in with `--fail-on`.

## Consequences
- A missing claim is not evidence. `no_provenance_found` means only that the file carries nothing we read.
- Users get a result they can reproduce and audit, at the cost of not catching AI images that carry no metadata.
- Adding a classifier, screenshot claims, a network service or signature validation would reverse this decision and needs a new OpenSpec change and a new ADR.

The detailed requirements and scenarios are in the specs under [`openspec/specs`](../../openspec/specs), starting with `ai-image-provenance`.
