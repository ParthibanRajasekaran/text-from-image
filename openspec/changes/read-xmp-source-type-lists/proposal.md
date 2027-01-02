## Why

The XMP reader gives no signal for a source type written as a list, for example `<Iptc4xmpExt:DigitalSourceType><rdf:Bag><rdf:li>...</rdf:li></rdf:Bag></Iptc4xmpExt:DigitalSourceType>`. An AI claim written that way is missed and the report carries no warning, which breaks the rule that a report never hides an AI claim without saying so. The first design accepted this as a known false negative. The IPTC property is a single value, but other tools write lists, and reading them costs little.

## What Changes

- Read the text or `rdf:resource` value of each `rdf:li` inside an `rdf:Bag`, `rdf:Seq` or `rdf:Alt` that is a direct child of a source type element, as a source type.
- Each value becomes its own source type, judged by the same exact full-URI rule as today.
- Replace the test that pins the old false negative.

## Capabilities

### Modified Capabilities
- `ai-image-provenance`: source types held in an RDF list are read.

## Impact

`packages/rendercheck/src/provenance/xmp.ts` and its tests. No new limit, warning, field or dependency: the existing signal listing cap covers any number of values, and the report shape and `api.baseline.json` do not change.
