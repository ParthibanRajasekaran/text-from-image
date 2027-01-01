# Rules for the verification core

Read the root `AGENTS.md` first. These rules apply to everything in this folder.

- **Pure logic, IO at the edges.** Matching, diffing and contrast are pure functions of their input. OCR and file reads stay in `ocr.ts` and `image.ts`.
- **Numbers are matched whole.** Go through `indexOfWhole` and `containsWhole` in `text.ts`; do not add a plain `includes` for expected text. DOM comparison stays a plain substring.
- **Failure kinds are a closed list** (`FailureKind` in `types.ts`). A new kind is a breaking, documented change.
- **Messages say what was measured.** Confidence and contrast are computed on the matched words. Do not claim more than OCR can know, and never write "verified", "authentic" or "genuine".
- **No network, no telemetry, no new dependency** without a maintainer decision recorded in an OpenSpec change.
- **Public names are pinned** in `api.baseline.json`. Every addition or removal edits that protected file and needs a maintainer's approval; a removal is also a breaking change.
