## 1. Reader
- [x] 1.1 Mark list elements under a source type element and treat their `rdf:li` children as source types in `xmp.ts`
- [x] 1.2 Update the header comment that named this as an accepted false negative

## 2. Tests
- [x] 2.1 Replace the accepted-false-negative test with the four scenarios, titled "ai-image-provenance: <Scenario name>"
- [x] 2.2 Cases: another RDF prefix, a different namespace with the same local names, a nested list, a bare word, an empty `rdf:li`, and a damaged list still fails the packet as before
- [x] 2.3 Random-byte and truncation tests still pass

## 3. Record
- [x] 3.1 CHANGELOG entry; baseline and schemas unchanged
