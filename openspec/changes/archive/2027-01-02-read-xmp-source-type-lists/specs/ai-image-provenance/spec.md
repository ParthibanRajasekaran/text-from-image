## ADDED Requirements

### Requirement: Source types in an RDF list are read
The system SHALL read each `rdf:li` value, as element text or an `rdf:resource` attribute, inside an `rdf:Bag`, `rdf:Seq` or `rdf:Alt` that is a direct child of an XMP source type element, as a source type, and SHALL judge it by the same exact full-URI rule as any other source type.

#### Scenario: Claim in a Bag
- **WHEN** an XMP source type element holds an `rdf:Bag` whose `rdf:li` text is the `trainedAlgorithmicMedia` term
- **THEN** the outcome is `ai_claim_in_metadata`, the same as when the value is written directly

#### Scenario: Claim in a resource item
- **WHEN** a source type element holds an `rdf:Seq` with `<rdf:li rdf:resource="...">` set to an AI term
- **THEN** the outcome is `ai_claim_in_metadata`

#### Scenario: List with a non-AI value
- **WHEN** the `rdf:Bag` holds only the `digitalCapture` term
- **THEN** the source type is listed and the outcome is `metadata_without_ai_claim`

#### Scenario: List elsewhere is not read
- **WHEN** an `rdf:Bag` holding an AI term sits under a property that is not a source type element
- **THEN** no source type is read from it
