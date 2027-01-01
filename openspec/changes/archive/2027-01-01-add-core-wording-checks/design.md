## Decisions

**Parse, do not grep.** The TypeScript parser gives string and template literals only, so comments, identifiers and type names that happen to contain "safe" or "real" are not flagged.

**Same list as provenance.** One list of banned words is reused from the provenance test helper. A word added there applies here.

**Failure messages run for real.** The four failure kinds are produced through `verifyText` with mocked OCR, so messages built from variables are checked too.
