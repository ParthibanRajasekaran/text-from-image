# Design

## Decisions

1. **Digit adjacency, nothing wider.** The failure mode is a number that is longer than the one expected. A rule about digits only keeps every other behaviour: `$14` matches `$14.00` because `.` is not a digit, and words still match inside longer words. A stricter token rule (word boundaries) would break documented uses.
2. **One helper for every path.** `containsWhole(haystack, needle)` in `text.ts` finds every occurrence and accepts the first that passes the digit rule. The pixel match, the line search and the DOM check call it, so the paths cannot disagree.
3. **Matched words by offset.** The words of the best line are joined with single spaces after the same normalisation as the line, and the match range in that string is mapped back to the words that overlap it. If the joined words do not contain the text (OCR spacing differs), the whole line is used, as before.
4. **Contrast: explain, do not change.** The measured ratio is a lower bound: anti-aliasing mixes the ink with the background, so it can fail good text but cannot pass bad text. Moving the estimate towards the extreme pixels would raise it, and could pass text that is hard to read. Without calibration data on real designs that is the wrong trade for a verification tool, so the message and the README state the bias and the remedies.
5. **Currency signs.** The English OCR data does not contain every currency sign. The README says so and points to `display: 'code'`; fixing it needs more language data, which is separate work.

## Risks

- A suite that passed on adjacent digits starts failing. Mitigation: it was a false pass; the changelog calls it out.
