# PO review: po3-provenance-read (provenance reader, @rendercheck/sdk 0.9.1)

Scope: `openspec/specs/ai-image-provenance/spec.md` (26 requirements), `packages/rendercheck/STABILITY.md`, `schemas/provenance-report.v1.schema.json`, README claims, `pages/Provenance.tsx`, CHANGELOG.
Evidence: source in `packages/rendercheck/src/provenance/*`, `src/cli/provenance.ts`, `src/mcp/provenance.ts`; the shipped CLI (`dist/cli/index.js`) and library (`dist/provenance/index.js`) run on 28 tiny fixtures I built in `/private/tmp/claude-501/-Users-anushkaparthiban/ec2fae37-f4fa-4dd1-88fa-f423297bb847/scratchpad/review/po/fx/` (generator: `mk.mjs`; probes: `t.mjs`). I did not run the vitest suite (it can write into the repo). Test names are cited from reading `__tests__/provenance/*`.

## 1. Verdict summary

Counts (26 spec requirements + 5 documentation claims + 1 interoperability criterion): Met 28, Partly met 2, Not met 0, Unverifiable 1.

The reader does what the written spec says, and does it strictly. The weakness is not conformance, it is coverage: the spec was written around PNG/JPEG plus ComfyUI and A1111 only, so the product misses most formats and several popular generators, and it says nothing when it does (`no_provenance_found` with an empty `warnings` list).

## 2. Features and acceptance criteria

### F1. Four outcomes and outcome selection
Criteria: "classify every input into exactly one outcome ... SHALL NOT contain a boolean field" (spec, Four outcomes); selection rules (Outcome selection).
- Met. `assess.ts:run` picks `ai_claim_in_metadata` / `metadata_without_ai_claim` / `no_provenance_found` from `signals` only. `ProvenanceReport` (`report.ts`) has no `is_ai`. Ran: comfy.png -> ai_claim_in_metadata; xmp-ps.jpg (digitalCapture) -> metadata_without_ai_claim; none.png -> no_provenance_found; textfile.png -> invalid.
- Unknown source type / manifest without source types: Met (`classifySourceType` returns `{ai:false}`; `addManifest` emits a non-claim signal).
- Conflicting signals: Met. Probe: XMP digitalCapture + remote ref + ComfyUI prompt gave three signals and outcome ai_claim (`t.mjs`).

### F2. Signals read
Criteria: C2PA manifest, XMP remote reference, XMP `DigitalSourceType`, PNG text in known generator format; "Any other metadata ... SHALL NOT count".
- Met for each. XMP: attribute form, element form and `rdf:resource` form all give a claim in a JPEG (xmp.jpg, xmp-elem.jpg, xmp-resource.jpg). XMP in PNG only via `iTXt` key `XML:com.adobe.xmp` (xmp-png-ai.png claim; the same packet in a `tEXt` chunk gives nothing, xmp-png-plain.png). Namespace is resolved, not matched by prefix (`xmp.ts` header comment).
- C2PA: `c2pa.ts` reads `c2pa.actions`, `c2pa.actions.v2` (+`__N`) assertions of the last `c2ma` manifest, `actions[].digitalSourceType` and `templates[].digitalSourceType`; ingredients -> `ingredients_not_scanned`. Met against the spec scenarios. Unverifiable against real files (see G1).
- Generator chunks (`pngtext.ts:recogniseGenerator`): ComfyUI `prompt` (object, non-empty, every value has `class_type`), `workflow` (`nodes` array), A1111 `parameters` (contains `Steps:` and `Sampler:`), read from tEXt/zTXt/iTXt. Met. Keys are case-sensitive: `Parameters` gives nothing (probe).

### F3. File formats
Criteria: spec "Unsupported format" (GIF -> invalid, reason names unsupported format); README "PNG and JPEG, decided from the file content"; site "It reads PNG and JPEG files. Other formats are reported as invalid." (`pages/Provenance.tsx:243`).
- Met. `container.ts:sniff` knows PNG (signature), JPEG (FFD8), else unsupported. Ran: gif, webp, avif, heic, tiff, text-file-named-.png all give `invalid`, reason `unsupported format: only PNG and JPEG files are read`, CLI exit 2.
- Not read (by spec, see section 5): WebP, AVIF, HEIC/HEIF, TIFF, GIF, JPEG XL, BMP, PDF, video. Also PNG `eXIf`, JPEG EXIF, IPTC-IIM (APP13), JPEG Extended XMP.

### F4. claim_strength and claim_kind
- Met. `assess.ts:addXmp` -> `unsigned` + `generated`/`composited_or_edited`; `addGeneratorChunk` -> `unsigned` + `generator_chunk`; `addManifest` -> `c2pa_not_validated`, kind of the first AI source type. Kind mapping in `sourcetypes.ts` matches the spec table. Schema enums match (`provenance-report.v1.schema.json` signal def).

### F5. Unreadable handling and incomplete scans
- Met by source and tests. `scanPng` lists damaged text as `png-text` unreadable, manifests as `c2pa`, bad XMP as `xmp`; `run()` keeps signals read before a container error and adds `scan_incomplete`; no signal read plus container error gives `invalid` (ran trunc.png -> `malformed container: chunk length runs past the end of the file`). latetext.png (prompt after IDAT, no IEND?) gave ai_claim.
- `listUnreadable` caps at 100 plus one aggregate entry (`assess.ts`). Met.

### F6. Numeric limits (README "Limits", spec "Documented limits", `limits.ts`)
- Met. Constants match the spec: 64 MiB, 1 MiB text/XMP/manifest, 10,000 chunks, 16 box / 32 data depth, 512 per value, 4,096 per report, 32 MiB inflate, 100 unreadable. Ran 20 values of 600 chars: 8 entries, 4096 code points total, `untrusted_data_truncated: true`, per-value `truncated: true`.
- Not testable here without large files: oversize and bomb scenarios; covered by `fixtures-limits.spec.ts`, `assess-budgets.spec.ts`, `load.spec.ts` (names read, not run).

### F7. Wording rules
- "Never 'not AI'": Met. No such string in `src/provenance`, CLI or MCP descriptions.
- `conclusive` always false: Met (`report.ts` type `false`, schema `const false`).
- Prohibited-uses line: Met. Single constant `PROHIBITED_USES` (`report.ts`), identical text in README, CLI text output and MCP description (I compared the strings).
- Notice in every output: Met. Text output always prints `notice:` and `prohibited uses:` (`renderText`), including with `--quiet` and for `invalid`.
- Banned words: Met. Source grep found hits only in comments (`clean`, `real`, `safe`, `trusted`). A whole-word case-insensitive regex over summary, notice, prohibited_uses, reason, warnings, descriptions and unreadable reasons for all 27 fixtures found none (`t.mjs`). banned.png ("realistic verified render") keeps the text only inside `untrusted_data`.
- Summaries: Met (templates in `report.ts:summarise`; strings match spec exactly).

### F8. Report fields and output
- Met. Report has `report_version`, `outcome`, `conclusive`, `summary`, `notice`, `prohibited_uses`, `signals`, `unreadable_signals`, `warnings`, `untrusted_data`, `untrusted_data_truncated`, `reason` (invalid only); schema and type agree. Text output (`renderText`) and `--json` carry the same fields except `ai_claim`-per-signal wording and `reason`.

### F9. Documentation claims
- README "What it reads" (package README ~l.160-164): Met.
- README limits and "does not" list (no EXIF, no pixel analysis, no signature validation): Met.
- Root README l.39-41 "the text chunks Stable Diffusion front ends write into PNG files": Partly met, see G2.
- STABILITY.md exit codes: "`0` when a report was produced ... `2` when an input ... was unusable": Partly met, see G9.

## 3. Consistency across surfaces

| Aspect | CLI | Library | MCP | Site / README | Verdict |
|---|---|---|---|---|---|
| Formats | PNG/JPEG, reason text | same | description says "PNG or JPEG" | site l.243 and README say PNG/JPEG | Consistent |
| `invalid` | printed on stdout, exit 2 | report object | normal result, not a tool error | README: "could not be used" | Consistent, and as specified |
| Notice/prohibited text | both lines always | constants | both in description | README quotes both | Consistent |
| Warning wording | `trailing_data` etc. | same | same | README does not list warning codes anywhere | Undocumented (G7) |
| Remote manifest | shown as a warning string `Remote manifest referenced, not fetched.` plus a signal | same | same | spec calls it a "note" | Works, but one fact is represented twice, in two shapes (G8) |

Naming is uniform (`png-text` with a hyphen vs `c2pa_not_validated` with underscores is the only mixed style; it is in the stable enum, so it is frozen).

## 4. Gaps

### G1. No real-world C2PA or generator sample anywhere in the corpus (severity: high)
- What: every fixture is built by `__tests__/provenance/builders/*` (synthetic). I found no file from a real C2PA producer or real ComfyUI/A1111 output in `__tests__/provenance/fixtures` or the root `__tests__/fixtures` (only OCR screenshots). The JUMBF layout, active-manifest rule (last `c2ma`), label matching and APP11 reassembly were "checked in task 1.1" per `c2pa.ts` comment, but no committed real file proves them.
- Evidence: `ls __tests__/fixtures` (5 OCR PNGs); `builders/jumbf.ts`, `builders/cbor.ts`; no vendor file names in tests (grep for openai/firefly/dall returned nothing).
- Impact: the headline use case (reading a claim from a file produced by a major generator) is unproven. A mismatch with real manifests (action wrapped differently, `digitalSourceType` carried elsewhere, CBOR tags, larger stores near the 1 MiB cap) would yield `no_provenance_found` or `unreadable_signals` with no test failing. I read the parsing code and it follows the published box layout, but I cannot confirm real interoperability.
- Fix: add 4 to 6 small real samples under `__tests__/provenance/fixtures/real/` (licence-clean files from the open C2PA test suite or the maintainer's own generator output, each under 200 KB: a JPEG with C2PA created-by-generator, a PNG with `caBX`, a camera-capture manifest, a ComfyUI PNG, an A1111 PNG). Extend `corpus.spec.ts` to run them with expected outcomes and kinds. Acceptance: tests pass on the real files; CHANGELOG notes the corpus.

### G2. Popular generators write chunks the reader does not recognise, and the report is silent about it (severity: high)
- What: only ComfyUI `prompt`/`workflow` and A1111 `Steps:`+`Sampler:` are recognised. My probes gave `no_provenance_found`, empty `unreadable_signals`, empty `warnings` for: InvokeAI (`invokeai_metadata` JSON chunk), NovelAI (`Software=NovelAI`, `Comment` JSON), Fooocus (`parameters` JSON, lowercase `sampler`), SwarmUI (`parameters` JSON with `sui_image_params`), and an A1111-style string in a JPEG EXIF `UserComment`. I built these from my recollection of each tool's format, so the exact keys are unverified; the point is that any chunk outside the three formats is invisible.
- Evidence: `pngtext.ts:recogniseGenerator` (three branches); probe table in section 2; `README.md:39-41` says "the text chunks Stable Diffusion front ends write".
- Impact: a user running the tool on a NovelAI or InvokeAI PNG gets "No provenance metadata was found ... inconclusive", which reads as if nothing was there while the file plainly carries generator text. The wording is honest ("inconclusive") but the report cannot tell "empty" from "contained text I do not know".
- Fix (two parts):
  1. Add a warning code `unrecognised_text_chunks` (count only, no text) when a PNG has text chunks that did not match, or `exif_not_read` when a JPEG has an Exif APP1 or PNG has `eXIf`. Files: `assess.ts` (collect during `scanPng`/`scanJpeg`), `report.ts` order list `WARNING_ORDER`, `schemas` (warnings are free strings, so no schema change), README warnings section. Acceptance: novelai.png and exif-a1111.jpg report outcome unchanged and the new warning; none.png has no warning.
  2. Separately, decide through an OpenSpec change whether to add formats (InvokeAI, NovelAI, Fooocus, SwarmUI). Each needs a spec scenario and a real sample (G1).

### G3. WebP, AVIF, HEIC are rejected as `invalid` with exit 2 (severity: high)
- What: any non-PNG/JPEG file is `invalid`, reason `unsupported format: only PNG and JPEG files are read`, CLI exit 2. The reason does not name the detected format.
- Evidence: ran webp.webp, avif.avif, heic.heic, tiff.tif, gif.gif: all invalid; `assess.ts:run` line `format === 'unsupported'`; `container.ts:sniff` has no RIFF/ftyp branch.
- Impact: WebP is the default output of many web services and chat UIs, AVIF/HEIC of phones and CDNs; C2PA is defined for WebP, AVIF and HEIF containers as well. In a batch with `--fail-on ai-claim`, exit 2 is also the "tool failure" code, so a folder of WebP files looks like a broken pipeline rather than "not supported". The summary "The file could not be used. See reason." sounds like a damaged file. Worse, a user who converts the WebP to PNG to get an answer will lose the metadata and receive `no_provenance_found` for the converted copy.
- By design vs gap: the PNG/JPEG limit is by design (spec, README, site, MCP all say so). Not telling the user which format was seen, or that converting would drop the metadata, is a gap. Adding WebP/AVIF/HEIC reading is a feature gap relative to what the claim "reads what an image's metadata claims" suggests.
- Fix: (a) sniff RIFF/WEBP, `ftyp` brands (avif, heic, heif, mif1), `GIF8`, TIFF headers and put the name in `reason` (e.g. `unsupported format: WebP (only PNG and JPEG files are read; converting the file removes its metadata)`). Files: `container.ts` (`Format` type), `assess.ts`, tests in `assess-container.spec.ts`; the spec scenario only requires the reason to "name the format as unsupported", so this fits. (b) Open an OpenSpec change for WebP (RIFF `XMP ` and `C2PA` chunks) as the first extra format; it is the cheapest. Acceptance for (a): webp.webp reason contains `WebP`; GIF reason contains `GIF`.

### G4. JPEG XMP in `Extended XMP` segments and EXIF are skipped silently (severity: medium)
- What: only `http://ns.adobe.com/xap/1.0/` APP1 is read; the `http://ns.adobe.com/xmp/extension/` segment gives nothing and no warning (xmp-ext.jpg -> `no_provenance_found`, no warnings). EXIF is not read (spec scenario "JPEG output of a generator" makes this explicit).
- Evidence: `container.ts:walkJpeg` (`XMP_HEADER` only); probe xmp-ext.jpg and exif-a1111.jpg.
- Impact: low for DigitalSourceType (normally in the main packet) but it makes the "whole-file scan" sentence in the spec stronger than the behaviour; EXIF omission is documented but not signalled per file.
- Fix: add the `exif_not_read` and `extended_xmp_not_read` warnings (same mechanism as G2) in `walkJpeg`, list them in `WARNING_ORDER`. Acceptance: xmp-ext.jpg and an Exif-bearing JPEG carry the warning.

### G5. `untrusted_data` entries cannot be tied to the signal they came from (severity: medium)
- What: entries are "in file order" but not every signal adds one (remote-reference signals and non-AI C2PA manifests with no source type add none). Probe: three signals gave two untrusted entries; only counting rules, not data, connect them.
- Evidence: `assess.ts` header comment ("In file order") and `addXmp`/`addManifest`; probe output in section 2.
- Impact: a consumer (agent or human) cannot tell which text belongs to which signal, so cannot reason about "which claim says what"; the report-level cap also drops later entries without saying which signal they belonged to.
- Fix: add optional `signal_index` (integer) to each untrusted entry; stable policy says optional fields can be added without bumping `report_version`. Files: `report.ts` (`UntrustedEntry`, `buildReport`), `assess.ts` (pass index), schema `untrusted_entry` def, README example. Acceptance: in the probe, entries reference signals 0 and 2.

### G6. A1111 recognition is a two-substring test, and ComfyUI `prompt` accepts a one-node object (severity: medium)
- What: any `parameters` text containing `Steps:` and `Sampler:` is an AI claim; any `prompt` JSON object whose values all have `class_type` is one. Probe: `Steps: and Sampler: in my notes` -> ai_claim_in_metadata; `{"a":{"class_type":"x"}}` -> ai_claim_in_metadata.
- Evidence: `pngtext.ts:recogniseGenerator`; spec "Parameters chunk in Automatic1111 form".
- Impact: false positive claims from arbitrary text. The report is labelled `unsigned` and the summary says anyone can add it, so the harm is bounded, but with `--fail-on ai-claim` a CI gate trips on trivial text. Also ComfyUI prompt text containing `NaN` (Python JSON writers can emit it) fails `JSON.parse` and is silently ignored (probe: `no_provenance_found`).
- Fix: low-cost tightening requires a spec change: A1111 requires `Steps: <digits>` and `Sampler: <word>` in the same line; ComfyUI prompt tolerates `NaN`/`Infinity`. If the maintainer prefers recall over precision, record that choice in the spec and README. Acceptance: probe strings above give the decided outcome in `pngtext.spec.ts`.

### G7. Warning codes are not documented (severity: low)
- What: `scan_incomplete`, `trailing_data`, `embedded_image_not_scanned`, `ingredients_not_scanned` and the remote-manifest sentence appear in the spec and code but nowhere in the package README or on the site; the schema says only "Short codes or notes". STABILITY says the list "can grow".
- Evidence: `grep -n warning packages/rendercheck/README.md` finds no code table; `assess.ts:WARNING_ORDER`.
- Impact: users cannot interpret a warning without reading source.
- Fix: add a table to README "Image provenance" and to `pages/Provenance.tsx` listing each code and meaning. Acceptance: a doc test that every string in `WARNING_ORDER` appears in the README.

### G8. Remote manifest is represented as both a signal and a free-text warning (severity: low)
- What: `addXmp` pushes a signal (`ai_claim:false`, description `XMP packet refers to a remote manifest.`) and a warning string that is a sentence, not a code, unlike every other warning. This makes `outcome` `metadata_without_ai_claim` for a file whose only content is a pointer to a manifest that was never read.
- Evidence: `assess.ts:addXmp`, `REMOTE_MANIFEST_NOTE` in `WARNING_ORDER`; spec scenario "Remote manifest reference" requires this outcome and the note, so behaviour is as specified.
- Impact: inconsistent warning vocabulary; `metadata_without_ai_claim` ("Metadata was present but made no AI claim") slightly overstates for a reference that could carry a claim.
- Fix: add a code `remote_manifest_not_fetched` next to the sentence (keep the sentence for compatibility), and consider a spec change so the summary mentions the unread reference. Acceptance: report has both.

### G9. STABILITY exit-code line contradicts the invalid case (severity: low)
- What: STABILITY.md says exit `0` "when a report was produced", but an `invalid` report is produced and printed with exit `2` (`cli/provenance.ts: if (report.outcome === 'invalid') return 2`). README and the CLI spec are correct.
- Fix: edit STABILITY.md "Exit codes" bullet to "`0` when a report with one of the three readable outcomes was produced". Acceptance: text matches `openspec/specs/provenance-cli/spec.md` "Exit codes".

### G10. Non-Latin-1 text in `tEXt` and newline replacement degrade `untrusted_data` (severity: low)
- What: `tEXt` is decoded as Latin-1 (correct per PNG), so tools that write UTF-8 into `tEXt` show mojibake. Newlines and tabs (category Cc) become U+FFFD per spec, so multi-line A1111 parameters show as one line with `�` (see the README example "a cat�Steps: 20 ...").
- Evidence: `pngtext.ts` `latin1`; `report.ts` `HIDDEN` regex; README JSON example.
- Impact: poorer readability only; no outcome effect. By design for the Cc rule.
- Fix: optional: keep `\n` and `\t` as visible escapes (e.g. a literal `\n`) instead of U+FFFD, via a spec change. Not urgent.

## 5. Coverage versus what people use: gap or by design

| Item | Status | Basis |
|---|---|---|
| PNG, JPEG | Supported | spec, README |
| WebP, AVIF, HEIC/HEIF, TIFF, GIF, JXL, video, PDF | Out of scope by design for v1 (spec "Unsupported format"); a real coverage gap for users (G3). No ROADMAP or spec entry plans them (grep for webp/avif/heic in openspec and ROADMAP found nothing). |
| C2PA in PNG `caBX`, JPEG APP11 | Supported | `container.ts`, `c2pa.ts` |
| C2PA signature, certificate, trust list validation | Out of scope by design, stated everywhere | spec "Signatures are not validated" |
| C2PA ingredient manifests | Not read by design; warning `ingredients_not_scanned` | spec |
| XMP `DigitalSourceType`, remote reference | Supported (UTF-8 packets only; UTF-16 and NUL-bearing packets are listed as unreadable) | `xmp.ts` |
| IPTC IIM (APP13), EXIF, PNG `eXIf`, Extended XMP | Not read; EXIF explicit by design, the rest unmentioned (G4) |
| ComfyUI `prompt`/`workflow`, A1111 `parameters` | Supported | spec |
| InvokeAI, NovelAI, Fooocus, SwarmUI, Midjourney/Firefly/DALL-E/Gemini specific chunks | Not read, no signal that something unknown was present (G2). Vendor-specific behaviour of the commercial tools I did not test: those tools are known to write C2PA and/or XMP source types, which this reader does read in principle, but G1 means no real file was tried. |
| Screenshots | Out of scope by design (ROADMAP l.34 and site) |
| Pixel classifiers | Out of scope by design (ROADMAP l.33, spec "No pixel-based inference") |

## 6. Fine but undocumented

- Format is chosen by leading bytes; a text file named `photo.png` gives `invalid` (spec scenario exists; README says "not the name"). Ran: Met.
- Unreadable PNG text chunks are listed as kind `png-text` regardless of key, because a damaged chunk hides its key (`assess.ts` header).
- XMP packets in a PNG `iTXt` are read only for key `XML:com.adobe.xmp`; `XML:com.adobe.xmp2` and case variants are ignored (`assess-budgets.spec.ts:226`).
- One signal per source-type value in an XMP packet, one per manifest (`assess.ts` header); a manifest's kind is that of its first AI source type.
- Usage log counts only outcome and duration, never a path or text; opt out with `RENDERCHECK_NO_USAGE_LOG=1` (README documents it).
- `Uint8Array` input that is not bytes returns an `invalid` report instead of throwing (`assess.ts:run`).

## 7. Documented but not (fully) true

- Root README l.39-41: "the text chunks Stable Diffusion front ends write into PNG files" implies broad Stable Diffusion front-end coverage; the reader recognises two formats (G2). Partly met.
- STABILITY.md "Exit codes": see G9. Partly met.
- Nothing else I checked is false: the four outcomes, wording rules, limits, "never uses the network" (no `fetch`/`http` import in `src/provenance`), the claim that EXIF and pixels are not read, and the PNG/JPEG-only statement in README, MCP description and site all match the code.

## 8. Not verified

- Behaviour on real C2PA files from any vendor (G1).
- Oversize (64 MiB), decompression-bomb and 10,000-chunk scenarios: read tests and code, did not run them.
- The vitest suite was not executed (read-only constraint).
