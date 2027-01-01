## Why

The provenance reader replaces hidden characters in text taken from an image before the text reaches a report. The spec names the categories exactly: Cc, Cf, Co, Cs, Zl, Zp and tag characters. An independent QA pass (QA1-05) showed that this list leaves an invisible channel open:

- Variation selectors (U+FE00 to U+FE0F, U+E0100 to U+E01EF, U+180B to U+180D) are category Mn, so they pass. Each character in the U+E0100 block can carry one byte, so a 512-character value hides 512 bytes of text and a report hides 4,096. A person sees nothing and a language model reads it.
- Invisible fillers also pass: U+034F, U+115F, U+1160, U+3164, U+FFA0 and the Braille blank U+2800.

The report tells an AI agent that the text is untrusted, and it is capped, so severity is low. But the tag-character channel is already closed on purpose, and this one is the same attack with a different block.

## What Changes

- The hidden-character set grows by an explicit list of code points (the variation selectors and invisible fillers above). Each is replaced with U+FFFD, exactly like the existing categories.
- The same set applies to file names and relative paths printed in a folder report, as it does today.
- Tests cover every listed code point, a hidden-message round trip, and ordinary text that must be left alone (letters, emoji, a variation selector is still replaced even inside an emoji sequence, stated in the design).
- README and SECURITY wording that lists the categories is updated.

No report field changes shape, so `report_version` stays 1.

## Capabilities

### Modified Capabilities

- `ai-image-provenance`: the "Metadata text is untrusted data" requirement lists the replaced characters.

## Impact

- Code: `packages/rendercheck/src/provenance/report.ts` (one regular expression).
- Docs: package README, CHANGELOG.
- Behaviour visible to users: text that contains a variation selector, including an emoji presentation selector, shows U+FFFD in that position. This is a deliberate trade, see the design.
- Out of scope: the Bag/`li` XMP form, trimming of Unicode spaces (QA1-06).
