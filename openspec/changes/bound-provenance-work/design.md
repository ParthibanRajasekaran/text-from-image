## Context

The reader is bounded by limits in `limits.ts`. Three bounds are incomplete: the inflate budget is charged only on success and on the output cap, signals are unlimited, and CDATA text is dropped.

## Decisions

1. **Charge damaged inflations at the worst case.** `zlib.inflateSync` does not return the bytes produced before it fails, so the real cost cannot be read. A failed inflation is charged `min(MAX_TEXT_VALUE_BYTES, remaining)`. After 32 damaged chunks the budget is gone and later chunks are reported as unreadable with the budget reason and `scan_incomplete`. Alternative considered: charge the compressed length. Rejected, because a tiny deflate stream can cost 1 MiB of work before failing, which is the attack. The cost is that a hostile file can use up the budget with damaged chunks so later valid chunks are not read; that is already the behaviour for valid ones, and the report says so with `scan_incomplete`.
2. **Cap listed signals at 1,000, decide the outcome from all.** Counters for signals read and for AI claims are kept separately from the list. Guarantee: if any AI claim was read, the list contains at least one AI claim. When the list is full and the first AI claim arrives, it is appended past the cap (so the list holds at most 1,001 entries) rather than replacing a non-claim entry, so file order of the rest is untouched. Alternative considered: deduplicate identical signals. Rejected, because it changes what "signals read" means and hides how many there were. The warning code is `signals_not_all_listed`; `scan_incomplete` is not reused because it means part of the file was not read, and here all of it was.
3. **Read CDATA as literal text.** The CDATA body is appended to the element's text with `&` written as `&amp;`, so the later reference decoding returns the literal characters. Only source type and provenance elements collect text, so nothing else changes. An unterminated CDATA section still makes the packet unreadable, as before.
4. **Comparison.** `provenance diff` compares listed signals. With the guarantee in decision 2 a claim cannot be hidden by the cap, so survived/changed/lost are decided as before; a report with the new warning is compared on what is listed.

## Risks

- A legitimate file with more than 1,000 signals loses detail in the list. Real files carry a handful; 1,000 is two orders of magnitude above that.
- Decision 1 can make a later valid claim unreadable. It is bounded, reported, and the same as the existing budget rule.
