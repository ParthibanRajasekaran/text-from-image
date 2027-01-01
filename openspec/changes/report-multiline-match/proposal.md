# Proposal

## Why
Issue #261 found that a successful multiline text assertion can display an unrelated line, confidence and bounding box. This makes the reported evidence misleading.

## What Changes
- Locate the contributing line span for a multiline match, rather than reporting a fuzzy neighbouring line.
- Measure the contributing words; report a combined region instead of a precise glyph box.
- Keep whole-number boundaries, exact matching and the OCR engine unchanged. Sparse canvas recognition is a separate investigation.

## Capabilities
### Modified Capabilities
- `core-verification`: report the evidence behind a multiline match.

## Impact
SDK assertion diagnostics, CLI and runner reports; no new input, dependency or network calls.
