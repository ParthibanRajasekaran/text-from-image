## Context

The reader is bounded by limits in `limits.ts`. Three bounds are incomplete: the inflate budget is charged only on success and on the output cap, signals are unlimited, and CDATA text is dropped.

## Decisions

1. **Charge a damaged inflation at the most it could have produced.** `zlib.inflateSync` does not return the bytes produced before it fails, so the real cost cannot be read. A failed inflation is charged `min(1 MiB, remaining, compressed length x 1032)`, or nothing when the data fails at the zlib header (no work was done, and charging it would let garbage starve a later valid claim): deflate cannot expand more than 1032 times, so the charge is never below the real cost, and a tiny garbage chunk costs almost nothing. Alternative considered: charge the cap for every failure. Rejected, because 9,000 tiny damaged chunks (an existing scenario) would exhaust the budget after 32 of them for no reason. Alternative: charge the compressed length only. Rejected, because a 1 KiB stream can cost 1 MiB before it fails, which is the attack. A hostile file can still use the budget up with damaged chunks so later valid ones are not read; that is already the rule for valid ones, and the report says so with `scan_incomplete`.
2. **Cap listed signals at 1,000, decide the outcome from all.** Counters for signals read and for AI claims are kept separately from the list. Guarantee: the summary is built from the listed claims, so the list shows a claim of every claim strength that was read. When the list is full and an AI claim of a strength not yet shown arrives, it is appended past the cap (so the list holds at most 1,002 entries: two strengths exist) rather than replacing an entry, so file order of the rest is untouched. Alternative considered: deduplicate identical signals. Rejected, because it changes what "signals read" means and hides how many there were. The warning code is `signals_not_all_listed`; `scan_incomplete` is not reused because it means part of the file was not read, and here all of it was.
3. **Read CDATA as literal text.** The CDATA body is appended to the element's text with `&` written as `&amp;`, so the later reference decoding returns the literal characters. Only source type and provenance elements collect text, so nothing else changes. An unterminated CDATA section still makes the packet unreadable, as before.
4. **Comparison.** `provenance diff` compares listed signals. With the guarantee in decision 2 a claim cannot be hidden by the cap, but a listed-only comparison is not a full one, so a report with `signals_not_all_listed` is treated like one with `scan_incomplete` and the comparison says so in its warnings.

## Risks

- A legitimate file with more than 1,000 signals loses detail in the list. Real files carry a handful; 1,000 is two orders of magnitude above that.
- Decision 1 can make a later valid claim unreadable. It is bounded, reported, and the same as the existing budget rule.
- Decision 4 reuses the `*_scan_incomplete` comparison warnings for a capped report. The name says the scan was incomplete and the report was, as far as listing goes; a new comparison warning would change the comparison schema.
