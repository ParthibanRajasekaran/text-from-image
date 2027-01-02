## Context

`tokenize` in `xmp.ts` reads a source type from an attribute, the element text, or an `rdf:resource` attribute of the source type element. Text is collected only for the element on top of the stack, so list children are never read.

## Decisions

1. **Mark the list, then the items.** An element in the RDF namespace named `Bag`, `Seq` or `Alt` whose parent is a source type element is a list. An `rdf:li` whose parent is such a list is treated as a source type element, so the existing text and `rdf:resource` handling applies unchanged. Only this exact shape is read: a list deeper inside, or under another property, is not.
2. **Namespaces by declaration.** The RDF namespace is resolved from `xmlns` declarations like the IPTC one, so any prefix works and a same-named element in another namespace does not count.
3. **No new limit.** Nesting is already capped by `MAX_ELEMENT_DEPTH` and the packet by `MAX_XMP_PACKET_BYTES`. Values go through the same signal listing cap, so a packet with thousands of items ends in `signals_not_all_listed`, not in extra work.
4. **Judged as before.** Each value is compared with the full IPTC term URI. A bare word in a list is not a claim, the same as outside a list.

Alternative considered: read every `rdf:li` anywhere under the source type element. Rejected, because it would read unrelated nested data as claims, and the only forms that exist in the wild are the direct list shapes above.

## Risks

A list that mixes an AI term and a camera term gives an `ai_claim_in_metadata` outcome, because any AI claim wins. That matches the existing rule for several source types.
