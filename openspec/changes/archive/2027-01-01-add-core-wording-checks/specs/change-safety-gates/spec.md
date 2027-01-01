## ADDED Requirements

### Requirement: SDK wording never claims what OCR cannot know
The system SHALL fail the tests when any string or template literal in the SDK source, or any failure message produced by `verifyText`, contains a banned word or phrase from the honest-wording list, and SHALL fail when `FailureKind` is not exactly `NOT_FOUND`, `LOW_CONFIDENCE`, `INSUFFICIENT_CONTRAST` and `DOM_MISMATCH`.

#### Scenario: Banned word in source text
- **WHEN** a source literal reads "the image is authentic"
- **THEN** the scan reports it with its file and line

#### Scenario: Source text is honest
- **WHEN** the scan runs over the SDK source
- **THEN** it reports nothing

#### Scenario: Failure messages are honest
- **WHEN** each failure kind is produced with mocked OCR
- **THEN** none of the four messages contains a banned word

#### Scenario: Failure kinds are a closed list
- **WHEN** a fifth failure kind is added to `FailureKind`
- **THEN** the test fails
