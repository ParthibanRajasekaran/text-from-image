## 1. Tests first

- [x] 1.1 Add tests titled `ai-image-provenance: Variation selectors carry no text`, `ai-image-provenance: Invisible fillers`, `ai-image-provenance: Ordinary text is kept` and `ai-image-provenance: Hidden characters in file names` in `__tests__/provenance/sanitise.spec.ts`, and confirm they fail first

## 2. Implementation

- [x] 2.1 Extend `HIDDEN` in `src/provenance/report.ts` with the listed code points
- [x] 2.2 Update the README and CHANGELOG wording

## 3. Verification

- [x] 3.1 Run the package suite, the site suite, eslint on changed files and `openspec validate close-invisible-text-channel --strict`
- [x] 3.2 Run a real file through the CLI (JPEG with hidden selectors) and confirm the output
