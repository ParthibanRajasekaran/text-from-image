# Proposal

## Why

People and AI agents increasingly need to know whether an image file was made by an
AI generator. Pixel-based detectors are unreliable on current generators. A 2026
benchmark of open detectors (arXiv 2602.07814) reports average accuracy below a third on
the newest commercial generators, and Deepfake-Eval-2024 (arXiv 2503.02857, 2025) reports
near-chance results for open-source detectors on in-the-wild deepfakes. A confident
verdict from a classifier would therefore mislead.
Provenance metadata that a file already carries is high precision when present, can be
read fully offline, and fits RenderCheck's promise that images never leave the machine.

## What Changes

- Add a `rendercheck provenance <file>` command and a `check_provenance` MCP tool that
  read provenance signals from an image file and return a structured report.
- Read three signal types, with no network access and no pixel analysis:
  - C2PA manifests (JUMBF boxes in JPEG APP11 and PNG `caBX`). Emitted by generators
    and tools that sign their output; OpenAI documents C2PA on ChatGPT and API images.
    Which other vendors sign by default is unverified and must not be claimed.
  - XMP/IPTC `DigitalSourceType`. The IPTC AI terms are `trainedAlgorithmicMedia`
    ("Created using Generative AI"), `compositeWithTrainedAlgorithmicMedia` ("Edited using
    Generative AI") and `compositeSynthetic` ("Composite including generative AI
    elements"). `trainedAlgorithmicData` is not an IPTC term: it is C2PA's own, normally used
    inside manifests, and it counts as an AI claim wherever it appears. `algorithmicMedia`
    (purely algorithmic) is not an AI claim. No emitter is
    claimed for v1: which generators and platforms write these terms by default is
    unverified.
  - Generator metadata in PNG text chunks (`tEXt`, `zTXt` or `iTXt`): ComfyUI `prompt`
    and `workflow` (either may appear alone) and the Automatic1111 `parameters` chunk.
    The key names are confirmed in the generators' source or documentation; the payload
    shapes are confirmed against real files in the first implementation task, before any
    reader is written. Automatic1111 writes JPEG and
    WebP settings to EXIF, which v1 does not read, so those are not detected.
- Report one of four outcomes: `ai_claim_in_metadata`, `metadata_without_ai_claim`,
  `no_provenance_found`, or `invalid`. The names say "claim" on purpose: unsigned metadata
  can be added to any image. There is no boolean `is_ai`, `conclusive` is always false,
  and the tool never says an image is "not AI", "real", "authentic" or "verified".
- Report, for each AI claim, its strength (`unsigned` or `c2pa_not_validated`) and kind
  (`generated`, `composited_or_edited` or `generator_chunk`).
- Scan the whole file: every XMP packet and text chunk, including duplicates. Bytes after
  the end of the image data are reported as a warning and not interpreted.
- v1 never validates C2PA signatures. Reports carry `validation: "not_performed"` and a
  `Validator` seam is reserved with no implementation.
- Treat metadata text as untrusted input. It appears only in a delimited, truncated,
  escaped `untrusted_data` field, never in a summary line.
- Exit codes: `0` when a report is produced, `2` for a tool error or an `invalid` file
  (empty, unsupported, oversized, or a malformed container with nothing readable), `1`
  only with an opt-in `--fail-on` flag. Corrupt metadata inside a readable file is listed
  in the report and does not change the exit code.
- Keep the code under `packages/rendercheck/src/provenance/` with its own export, so
  Playwright and Cypress users do not load it.

Out of scope for v1:
- Screenshots and any image captured from a rendered page. They lose provenance
  metadata, so v1 makes no claim about them.
- Any ML classifier, pixel forensics or invisible-watermark decoding (including
  SynthID). A classifier is a possible v2 and is not designed into v1.
- C2PA signature, certificate and trust-list validation.
- EXIF parsing, and formats other than PNG and JPEG.
- A published "honest verdict" specification and a public conformance corpus. These are
  planned as a separate, later change that builds on this one.

## Capabilities

### New Capabilities
- `ai-image-provenance`: reading provenance signals from an image file and reporting
  one of four honest outcomes, with bounded and safe parsing of untrusted input.
- `provenance-cli`: the `rendercheck provenance` command, its output formats and exit
  codes.
- `provenance-mcp`: the `check_provenance` MCP tool and how it handles file paths,
  base64 input and untrusted metadata text.

### Modified Capabilities
<!-- None. openspec/specs/ is empty, so there are no existing capabilities to modify. -->

## Impact

- New code: `packages/rendercheck/src/provenance/` (container scanning for JPEG and
  PNG, C2PA/JUMBF reader, XMP reader, PNG text reader, outcome assessment).
- Touched code: `src/cli/index.ts` (new command and help text), `src/mcp/server.ts`
  (new tool), `src/cli/usage.ts` (an optional `outcome` field), `tsup.config.ts` and
  `package.json` (a new build entry, an export, and the `test:offline` script so the
  existing no-network CI run covers the new tests). The existing `loadImage` is not
  reused, because it reads without a size limit and decodes base64 leniently.
- New dependencies: none. Parsers for PNG chunks, JPEG markers, XMP and a small CBOR
  subset are written in the package. If the CBOR decoder is later replaced by a
  library, it must be MIT, Apache-2.0 or BSD and is recorded in `design.md`.
- Compatibility: not breaking. Existing `verify` and `read` behaviour, exit codes and
  Node `>=18` support are unchanged.
- Risks: hand-written parsers on untrusted input (mitigated by size, depth and count
  caps and corrupt-input tests), prompt injection through metadata text, and users
  reading `no_provenance_found` as "human made" (mitigated by fixed caveat text on
  every output).
- Fixtures: because v1 never validates signatures, test fixtures can be synthetic,
  well-formed manifests and chunks generated by script. No real signed images are needed.
- Limits (file size, chunk count, nesting depth, text caps) are set in the spec and are
  first estimates, to be checked against real files in the first implementation task.
- Items to confirm before any reader is written (the first task): the generator chunk
  shapes (`class_type` nodes, `nodes` array, `Steps:` and `Sampler:`) against real files,
  and how the JPEG APP11 fragments of a C2PA manifest are reassembled. The reader fails
  safe if any of them is wrong.
