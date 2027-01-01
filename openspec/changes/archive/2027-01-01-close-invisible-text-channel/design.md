## Context

`sanitiseUntrusted` and `sanitiseName` in `src/provenance/report.ts` share one pattern, `HIDDEN`, built from Unicode general categories. Category tests cannot express "invisible but not a format character": variation selectors are Mn, Hangul fillers are Lo, the Braille blank is So.

## Decisions

**An explicit code point list, not a wider category.** Replacing all of Mn would damage combining accents in real text (for example, a decomposed letter with an acute accent). An explicit list keeps legitimate text intact and is easy to audit. The list is: U+034F, U+115F, U+1160, U+17B4, U+17B5, U+180B to U+180D, U+180F, U+2800, U+3164, U+FE00 to U+FE0F, U+FFA0, U+E0100 to U+E01EF.

**Emoji presentation selector (U+FE0F) is replaced too.** A heart followed by U+FE0F renders as an emoji; after replacement it shows the heart, then a replacement character. Keeping U+FE0F alone would leave one byte of capacity per character and make the rule harder to state and test. The cost is cosmetic, inside a field already labelled untrusted, so the simple rule wins.

**Same list for names.** Folder reports print file names that an attacker controls. They already use the same pattern; the change applies there with no extra code.

**Spec lists the code points.** The requirement text names the categories and the extra characters, so a reviewer can check the code against one sentence. It stays under 500 characters by moving the list into a second requirement.

## Risks

- A future Unicode version may add invisible characters. The list is a known gap by nature; the spec says so and the category rule still covers new format characters.
