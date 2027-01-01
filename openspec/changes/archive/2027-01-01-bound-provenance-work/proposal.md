## Why

An independent QA pass on the provenance reader found three gaps between what the documentation promises and what the code does (PRD gap register, QA1-02, QA1-03, QA1-04):

- The 32 MiB inflate budget does not count a compressed chunk whose zlib stream is damaged. Each such chunk inflates up to 1 MiB and is charged nothing, so 9,995 damaged chunks in a 52 MiB file cause about 10 GiB of inflate work, 2.6 seconds and 409 MB of memory, and the report never says the scan was incomplete.
- The number of signals in a report has no limit. A 63 MB file of 60 XMP packets gives 2.2 million signals, a 130 MB report and about 1 GB of memory. Unreadable signals are capped at 100; readable ones are not.
- An XMP source type wrapped in a CDATA section is well-formed XML, but the reader skips the section. An AI claim disappears, and the report says `no_provenance_found` with no warning and no unreadable entry. That is a silent false negative on the one thing the tool exists to report.

## What Changes

- A compressed text chunk that fails to inflate is charged to the inflate budget at the most it could have cost, so the budget holds for damaged data and the existing budget behaviour (later chunks unreadable, `scan_incomplete`) applies.
- At most 1,000 signals are listed in a report, in file order. The outcome is still decided from every signal read. If an AI claim of a strength the list does not yet show falls past the cap, it is listed after the others (at most two more entries), so the list never contradicts the outcome or the summary. A report that was cut carries the new warning `signals_not_all_listed`.
- The text of a CDATA section inside an XMP source type element is read as the value, literally (no entity decoding inside CDATA).
- The limits table in the README and the site is updated, and `limits.ts` gains one constant.

No field of the report changes shape. `warnings` is an open list of short codes, so the new code is additive and `report_version` stays 1.

## Capabilities

### Modified Capabilities

- `ai-image-provenance`: the whole-file work bounds (inflate budget for damaged chunks, listed signal cap) and how an XMP source type value is read (CDATA).

## Impact

- Code: `packages/rendercheck/src/provenance/pngtext.ts`, `assess.ts`, `limits.ts`, `xmp.ts`.
- Docs: package README limits, `STABILITY.md` warning list if it names codes, CHANGELOG.
- Behaviour visible to users: a file that used to report `no_provenance_found` because of CDATA now reports the claim; a report from a file with more than 1,000 signals lists 1,000 and warns. Released as a minor, with the CDATA change described as a fix.
- Out of scope: invisible-character hardening of untrusted text (QA1-05, separate change), XMP carried in PNG `tEXt`/`zTXt` chunks or JPEG Extended XMP (documented by design).
