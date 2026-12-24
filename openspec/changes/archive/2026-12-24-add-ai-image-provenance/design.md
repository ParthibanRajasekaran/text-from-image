# Design

## Context

See `proposal.md` for motivation and the specs for requirements. Current state that shapes the approach:

- `packages/rendercheck` is pure JavaScript for runtime code, `engines` is Node `>=18`, and its runtime dependencies are `pngjs`, `jpeg-js`, `tesseract.js` and a language data package.
- The CLI (`src/cli/index.ts`) and the MCP server (`src/mcp/server.ts`) both call helpers in `src/cli/run.ts`. Every existing command is a pass or fail assertion with exit codes `0`, `1` and `2`. In `main()`, errors are thrown and printed on standard error with exit `2`.
- `loadImage` in `run.ts` reads the whole file with no size check, and decodes base64 leniently (Node's `Buffer.from` silently skips whitespace and invalid characters). It cannot be reused for hostile input. In `index.ts` it runs right after the command check, so a new command must branch before it.
- `decodeImage` decodes pixels. Provenance never needs pixels.
- The usage log (`src/cli/usage.ts`) stores `surface`, `tool`, `pass`, `failure` and `ms`, and nothing else. `logUsage` takes `Omit<UsageEvent, 't'>`, so adding an `outcome` field means changing the type. It honours `RENDERCHECK_NO_USAGE_LOG=1`.
- `tsup.config.ts` lists build entries one by one, and `package.json` has an `exports` map with `types`, `import` and `require` for each entry. A new export needs both.
- CI: the `rendercheck-sdk` job in `.github/workflows/quality.yml` builds the package, runs `npm test`, then runs `npm run test:offline`, which is `unshare -rn ... vitest run __tests__/offline.spec.ts` and names only that one file. Tests added elsewhere do not run without the network unless that script is extended. `unshare` is Linux only.
- `__tests__/offline.spec.ts` and `__tests__/cli-mcp.spec.ts` already exist and are the places to extend.

## Goals / Non-Goals

**Goals:**
- One pure, bounded parser that turns bytes into one `ProvenanceReport`, used unchanged by the CLI and MCP.
- Behaviour that is easy to fixture-test with no network and no signing keys.
- Zero new runtime dependencies, and no cost for users who never call it.

**Non-Goals:**
- Signature, certificate or trust-list validation (a `Validator` seam is reserved, nothing implements it).
- Any ML, pixel analysis or OCR. A cross-modal idea (combining OCR text with metadata) is a separate future change, because v1 declares screenshots out of scope.
- EXIF, WebP, AVIF, ExtendedXMP, ingredient manifests and trailing-data parsing.
- Restricting which local paths the MCP tool may read. That exposure already exists for `verify_text` and `read_text` and is a separate decision.

## Decisions

### 1. Module layout, exported separately

```
src/provenance/
  index.ts       public API: checkProvenance(bytes) -> ProvenanceReport
  limits.ts      the numeric limits from the spec, in one place
  report.ts      ProvenanceReport type, fixed notices, prohibited-uses text, sanitiser
  container.ts   magic-byte sniff, PNG chunk walker, JPEG segment walker
  pngtext.ts     tEXt / zTXt / iTXt readers with capped inflate
  xmp.ts         XMP packet finder and DigitalSourceType reader
  c2pa.ts        JUMBF box reader and a small CBOR reader
  assess.ts      signals -> outcome, claim_strength, claim_kind
  load.ts        bounded file loader and strict base64 loader (the only fs use)
```

Everything except `load.ts` is a pure function over `Uint8Array`. A new tsup entry `provenance/index` and a package export `./provenance` (with `types`, `import` and `require`, like the others) expose it. It is not re-exported from `./core`, so Playwright and Cypress users never load it. The CLI bundle is CommonJS only (the `files` list strips the ESM CLI), and it inlines the provenance code, which is fine.

*Alternative rejected:* a separate package. It would duplicate the CLI and MCP wiring and add a release surface for a small module. The proposal records when to revisit that.

### 2. One result type, one renderer

`assess` builds one `ProvenanceReport` object. The CLI text mode, CLI `--json` and the MCP result all serialise that same object. Text output comes from one `renderText(report)` function. The fixed notice, the `prohibited_uses` text, `report_version` and `conclusive` are set in `report.ts` and nowhere else, so surfaces cannot drift.

### 3. How offline operation is guaranteed

Not just by intent. Five layers:
- **No code path exists.** There is no HTTP client, no remote manifest fetch and no trust-list loader. An XMP `dcterms:provenance` pointer is only read as a string.
- **Import allow-list.** A test parses every file under `src/provenance/**` and fails on any import or `require` (static or dynamic, with or without the `node:` prefix) of `net`, `http`, `https`, `http2`, `dns`, `tls`, `dgram`, `child_process` or `worker_threads`. Only `load.ts` may import `fs`, and only `zlib` is used for inflate.
- **Runtime stub.** A test replaces `fetch` and the `net` and `http` entry points with functions that fail the test when called, then runs the whole fixture corpus. This covers the main thread only, so the allow-list is the guard against worker threads.
- **No-network CI run.** The `test:offline` script is extended to also run the provenance corpus test, so CI exercises it with the network namespace removed. This is Linux only, as the existing script already is.
- **No dependency on a native C2PA library**, which would also bring its own download behaviour.

### 4. Container walkers

Both walkers return `{ signals, warnings, error? }` and never throw. A shared rule decides the outcome of a container error: if at least one signal was read before it, scanning stops, the signals read are kept and the warning `scan_incomplete` is added; if none was read, the result is `invalid` with a reason. A file with more than 10,000 chunks or segments gives `scan_incomplete` once the 10,000th has been read, with the outcome following the signals read. A file with exactly 10,000 is scanned in full.

**PNG.** Check the 8-byte signature. Then loop: read the 4-byte length and 4-byte type, reject a length that runs past the end of the file, handle the chunk if it is `tEXt`, `zTXt`, `iTXt` or `caBX`, skip its data and CRC (CRC is not checked, since nothing depends on it), and count it. The first `IEND` ends the image. Any bytes after it become the warning `trailing_data` and are not read. A PNG that ends between chunks without an `IEND` is a container error: signals already read are kept with `scan_incomplete`, and with none read the result is `invalid`.

**JPEG.** Check `FFD8`. Walk segments: for each marker with a length field, read the length (reject one that runs past the end), handle `APP1` XMP packets (header `http://ns.adobe.com/xap/1.0/`), `APP11` JUMBF fragments, and note an `APP2` with the `MPF` identifier as the warning `embedded_image_not_scanned`. At `SOS`, skip the segment header and then scan the entropy-coded data byte by byte: `FF00` is stuffing and `FFD0` to `FFD7` are restart markers and both continue; any other `FFxx` marker ends the scan data. `EOI` ends the image, and any bytes after it become `trailing_data`. EXIF thumbnails are not examined, because EXIF is out of scope.

*Alternative rejected for both:* decoding with `pngjs` or `jpeg-js` and reading their metadata. They decode pixels, do not expose unknown chunks reliably, and would run pixel code on hostile files.

### 5. C2PA: a small reader, no signature work

A hand-written JUMBF box reader finds the manifest store. Task 1.1 checked the layout against the C2PA specification (2.2 and 2.5) and against three real JPEG files from the `contentauth/c2pa-rs` test fixtures (`C.jpg`, `CA.jpg`, `CACA.jpg`). Read here as: confirmed on real files, confirmed in the specification only, or not confirmed.

- **JPEG (confirmed on real files):** each `APP11` segment payload starts with `JP` (`0x4A50`), a 2-byte box instance number, a 4-byte sequence number, then box data. In all three files the instance number is the same for every fragment and the sequence numbers run 1 to N with no gaps. Fragments are grouped by instance number and ordered by sequence number. Every continuation fragment repeats the first fragment's 8-byte `LBox`/`TBox` header; the repeat is stripped, and a fragment whose repeated header differs makes the manifest unreadable. The C2PA text itself only says `APP11` segments per ISO/IEC 18477-3 and ISO 19566-5, so the field layout rests on these files, not on C2PA wording.
- **Extended box length (not confirmed):** no sample used an `LBox` of 1 and the C2PA text does not mention it. The reader treats it as unreadable until a fixture shows otherwise.
- **PNG (specification only):** the `caBX` chunk is ancillary, private and not safe to copy, and version 2.5 says it shall precede `IDAT`. No real PNG carrying a manifest was found, so that the chunk holds the JUMBF data directly is not confirmed on a real file. The reader accepts `caBX` anywhere and relies on built fixtures for tests.
- **Active manifest (confirmed in the specification, section 15.5):** the last manifest superbox in the manifest store is the active one. In `CACA.jpg` the store holds two manifests and the last one points at the first through a `self#jumbf=` reference.
- **Ingredients (corrected):** ingredient manifests may be embedded in the same store and are referenced by hashed JUMBF URI, but an ingredient assertion does not always bring its manifest along (`CA.jpg`). Ingredient manifests are never read, and their presence is noted as `ingredients_not_scanned`.
- **Actions (confirmed on real files and in the specification):** `C.jpg` and `CA.jpg` use the label `c2pa.actions` and `CACA.jpg` uses `c2pa.actions.v2`. `digitalSourceType` appears in each action and, for version 2, in action templates. Values are full URIs: IPTC terms under `http://cv.iptc.org/newscodes/digitalsourcetype/` and C2PA terms under `http://c2pa.org/digitalsourcetype/` (`empty` and `trainedAlgorithmicData`). `C.jpg` carries `http://cv.iptc.org/newscodes/digitalsourcetype/algorithmicMedia`, which is not an AI claim and makes a useful fixture.
- **Legacy form (not tested):** older files may carry a bare string such as `c2pa.trainedAlgorithmicData`. Under the exact full-URI rule it is not an AI claim, which is a false negative and not a false claim.
- **Data depth** is counted from the top-level item of an assertion's data as level 1, so an action's `parameters` value already sits three levels down (the assertion map, the `actions` array, the action map). The limit is 32 levels of data in total.
- **Box depth** is counted from the manifest store as level 1 and counts superboxes only, so leaf boxes never count. A store holding a manifest holding an assertion store is already 3 deep. The limit is 16, so 16 levels are read and 17 are not.
- The reader extracts source type values only. It does not extract `claim_generator`, certificates or signatures.

A small CBOR reader decodes only what is needed. It is about 100 lines and iterative with an explicit stack (no recursion). It enforces depth 32, an element budget and the 1 MiB manifest size, accepts definite and indefinite lengths, skips tags, and builds only null-prototype objects while ignoring `__proto__` keys. Any violation makes that signal unreadable, never a thrown error.

*Alternatives rejected:* `@contentauth/c2pa-node` (native binaries, a Node 22 requirement reported by its README, and a licence stated at repo level but not in the package README, so unverified); `cbor` or `cbor-x` (extra dependency surface, and neither lets us enforce our own step budget on hostile input).

Where a layout detail is not confirmed (extended box length, PNG `caBX` on a real file), the reader reports the manifest as unreadable. It never guesses a claim.

### 6. XMP and text chunks: a small tokenizer, no XML parser

- XMP packets come from JPEG `APP1` segments and from PNG `iTXt` chunks keyed `XML:com.adobe.xmp`.
- A packet containing `<!DOCTYPE` or `<!ENTITY` is unreadable, which removes entity-expansion attacks.
- Comments (`<!-- -->`) and CDATA sections are removed before matching, so a claim written inside one is never read.
- A small tokenizer reads `xmlns:` declarations and accepts any prefix bound to `http://iptc.org/std/Iptc4xmpExt/2008-02-29/`, so a different prefix still matches. It reads `DigitalSourceType` as an attribute value, as element text, or as an `rdf:resource` attribute, and applies the spec's exact full-URI match. It also reads `dcterms:provenance` for the remote-manifest note.
- *Cost, stated plainly:* without a real XML parser, unusual constructs (character entities in the URI, ExtendedXMP, exotic encodings) can be missed. That is a false negative, never a false claim, and `conclusive` is always false.
- PNG text: `tEXt` (Latin-1), `zTXt` and compressed `iTXt` (UTF-8), inflated with `zlib.inflateSync` and its `maxOutputLength` option set to 1 MiB. Hitting the cap makes the chunk unreadable. `JSON.parse` of a generator payload is wrapped in `try`/`catch`; a parse failure means the chunk is not a signal.
- Generator recognition follows the spec: `prompt` is a JSON object where every value is an object with `class_type`; `workflow` is a JSON object with a `nodes` array; `parameters` contains both `Steps:` and `Sampler:`. Task 1.1 checked these against the generators' source (no real generator images were found):
  - **ComfyUI:** `SaveImage` writes `prompt` as the JSON of the API-format dictionary, and the server rejects a node without `class_type`, so every node in a ComfyUI-written `prompt` has one. `workflow` is added from the frontend's extra data, so `prompt` alone is normal for API submissions, and either chunk may appear alone. The `nodes` array in `workflow` was not checked against a real file. `--disable-metadata` writes neither chunk.
  - **Automatic1111:** the key is `parameters`. It is written as `tEXt`, or as uncompressed `iTXt` when the text is not Latin-1, so the reader accepts both. A genuine value is the prompt, an optional negative prompt line, then a settings line starting `Steps:` and normally containing `Sampler:`. `Sampler:` is left out when its value is empty, so requiring both terms can miss a genuine file. That is a deliberate false negative, never a false claim.
  - The IPTC XMP namespace is `http://iptc.org/std/Iptc4xmpExt/2008-02-29/`, and IPTC term URIs use `http`, not `https`.

### 7. Limits as step budgets, not clocks

`limits.ts` holds the spec's numbers. Each parser receives a small budget object and decrements it per chunk, box or element. Tests assert the counters and outcomes. Wall-clock time appears only as a generous backstop in CI.

*Alternative rejected:* a timer. It is flaky on busy CI machines and does not bound memory.

### 8. Loaders are separate, strict and typed

`load.ts` never reuses `loadImage`, and never throws for an expected condition. It returns `{ kind: 'bytes', bytes }`, `{ kind: 'too_large', size }` or `{ kind: 'tool_error', message }`, and the callers turn `too_large` into an `invalid` report with a size reason.

- **Paths:** open with `O_NONBLOCK` so a named pipe cannot hang the open, call `fstat` on the descriptor, require a regular file, reject a size over 64 MiB, then read at most 64 MiB plus one byte. This avoids a race between checking and reading.
- **Base64:** remove at most one `data:image/<type>;base64,` prefix (the type may contain letters, digits, `.`, `+` and `-`, for example `svg+xml`), then require length at most 89,478,488, a multiple of four, only standard alphabet characters, and `=` only at the end. Reject before decoding. A refused string is a call error with no report, while an over-limit file is an `invalid` report, because a file exists and can be measured. A string within the cap can still decode to slightly more than 64 MiB, so check the decoded length and return `too_large`.

### 9a. Work and report size are bounded across the whole file

The per-value limits alone do not bound a whole file: 10,000 chunks that each inflate to 1 MiB would be 10 GiB of work and memory. The evaluator measured a process crash and a 34 second stall on files of 10 to 13 MiB. So three more rules apply: a shared budget of 32 MiB of inflated text per file (chunks after it are listed unreadable and the scan is marked incomplete); untrusted text is truncated when it is collected, using a flat copy because a plain `slice` keeps the whole parent string alive; and at most 100 unreadable signals are listed individually, with one summary entry for the rest. Signals stay uncapped, because the 10,000 chunk limit already bounds them.

### 9. Untrusted text handling

One function, `sanitiseUntrusted`, walks code points, replaces any in Unicode categories Cc, Cf, Co, Cs (lone surrogates included), Zl and Zp (which covers bidi controls, zero-width characters and tag characters) with U+FFFD, then cuts to 512 code points and enforces the 4,096 total. Caps count code points after replacement and before JSON encoding. Each entry is `{ text, truncated }`. There is one entry per signal, in file order: the whole value of a `prompt`, `workflow` or `parameters` text chunk, the source type value of an XMP packet, and the source type value of each action in a manifest. Summaries are built only from the fixed templates in the spec, and every report key is a static string, so file text cannot become a field name.

### 10. Exit codes and why

| Outcome | CLI exit | MCP `isError` | Why |
|---|---|---|---|
| `ai_claim_in_metadata` | 0 (1 only with `--fail-on ai-claim`) | false | A report is information, not a failed assertion |
| `metadata_without_ai_claim` | 0 | false | Same |
| `no_provenance_found` | 0 | false | Absence must never read as a pass or a fail |
| `invalid` | 2 | false | The file is unusable; scripts should notice, but an agent should still read the reason |
| tool or argument error | 2 | true | The call failed, not the inspection |

`1` keeps its existing meaning, "your assertion failed", and appears only when a user opts in to an assertion.

*Alternatives rejected for `invalid`:* exit 0 (a failed scan would look like a clean one to a script), and a distinct exit code per outcome (it tempts scripts to treat 0 as "not AI").

### 11. CLI and MCP wiring

- **CLI:** add a `provenance` branch in `index.ts` that runs before `loadImage` and the `verify` and `read` checks, so the lenient loader is never called. It validates arguments first (no file, or a second file, exits 2; an unknown `--fail-on` value exits 2 before any file is read). It returns a normal result for `invalid` (report on standard output, exit 2) instead of throwing into the existing error path, and it writes the exit-code reminder to standard error in text mode unless `--quiet` is set, and nothing to standard error in `--json` mode. `parseArgs` gains `fail-on` (string) and `quiet` (boolean); other commands ignore them, so their behaviour is unchanged. The `parseArgs` option table is exported so the option-matrix test can enumerate it.
- **MCP:** register `check_provenance` beside the existing tools. Input is `image_path` or `image_base64`, validated for exactly one before anything is read. The description is built from the shared constants.
- **Usage:** extend `UsageEvent` with an optional `outcome` and change the `logUsage` parameter type to match. Log `surface`, `tool`, `outcome` and `ms` only. `summarize` is unaffected, because it counts by tool and by `pass`.

### 12. Test strategy

- **Fixtures are generated at test run time**, into a temporary directory, by builder code in `__tests__/provenance/`. Nothing generated is committed. A fixture map in code gives the expected outcome for each file, and every builder has a decode-back test proving it wrote what it meant to.
- Fixtures cover: stripped, ComfyUI `prompt` only and `workflow` only, A1111 `parameters`, each text-chunk type, XMP with each IPTC term and attribute, element and `rdf:resource` forms, duplicate packets, comments and CDATA, late chunks, trailing bytes, truncated and corrupt files, decompression bombs, deep nesting, injection text, and well-formed synthetic manifests (including "forged camera" ones and a remote reference). No real signing is needed because nothing is validated.
- **Invariants checked with a seeded random loop** (no new dependency): every byte string yields exactly one outcome and never throws; truncating or flipping bytes never creates an AI claim that was not in an intact signal; adding a non-claim text chunk before the first `IEND` never removes a claim while the chunk limit is not reached; reordering the chunks that come before the first `IEND` keeps the outcome; changing signature bytes or image data leaves the report unchanged; the same bytes give an identical report; limits are never exceeded.
- **Wording scans:** a test scans all text this feature writes, in every format and option combination, for the banned words and checks the fixed notice is present.
- **Traceability:** a test reads the scenario headings from the specs and fails if a scenario has no named test. Names are keyed by capability and scenario, because one name appears in two capabilities.

## Risks / Trade-offs

- **Hand-written parsers on hostile input** → hard budgets, iterative parsing, null-prototype objects, no XML parser, the random-mutation invariants, and every failure becomes data, not an exception.
- **Unverified C2PA layout details** → fail safe (unreadable, never a claim), confirmed against real files in task 1.1 before implementing.
- **A forged AI claim implicates an innocent image** → every claim is labelled unsigned or "Manifest present, signature not validated.", wording says "claims", and the prohibited-uses statement is in every report.
- **`no_provenance_found` read as "human made"** → fixed notice, `conclusive: false` everywhere, no exonerating words, and a reminder line in CLI text mode.
- **No validation means a camera manifest and a forged camera manifest look identical** → accepted for v1 and stated in every C2PA signal. Validation is a later, optional change.
- **Metadata present only in EXIF, in other formats or in constructs the tokenizer skips is missed** → documented as out of scope, with a spec scenario for A1111 JPEG output.
- **The no-network CI run is Linux only** → the import allow-list and the runtime stub still run everywhere.
- **Package size and Node 18 compatibility** → no new dependencies, plain syntax only, and an entry that keeps the module out of `./core`.

## Migration Plan

Additive only. A new command, a new MCP tool and a new export, with no change to existing behaviour or exit codes. To roll back, remove the command, tool and export. Nothing is persisted except the optional local usage record.

## Open Questions

- Whether the help text should label the command experimental.
- Resolved before task 8.3: a source type found only in a version 2 action template counts as an AI claim. Reason: a template supplies the default source type of the actions that use it, so ignoring it could print "made no AI claim" for a file whose metadata does claim AI. The cost is a possible claim from a template that no action uses, which the summary wording ("claims", unsigned or not validated) already tolerates. The spec now says every action and every action template, and a scenario and fixture cover it.
- No real PNG with a C2PA manifest and no real ComfyUI or Automatic1111 images were available when task 1.1 ran. Tests use built fixtures for those, and the readers fail safe. If real samples turn up, add them as extra fixtures.
- ExtendedXMP and WebP support, deferred until someone needs them.
