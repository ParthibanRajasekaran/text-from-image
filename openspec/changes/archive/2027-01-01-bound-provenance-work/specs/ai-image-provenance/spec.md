## MODIFIED Requirements

### Requirement: Whole-file work is bounded
The system SHALL inflate at most 32 MiB of compressed text in total per file, counting a chunk that fails to inflate at the most it could have produced (nothing when it fails at the zlib header), listing later compressed chunks as unreadable and adding the warning `scan_incomplete`. It SHALL list at most 100 unreadable signals individually, summarising any further ones in one final entry that states how many were not listed.

#### Scenario: Inflate budget used up
- **WHEN** a PNG carries compressed text chunks that would inflate to more than 32 MiB in total
- **THEN** chunks after the budget is used up are listed in `unreadable_signals` with a budget reason, the warning `scan_incomplete` is present, and signals read before that still count

#### Scenario: Damaged chunks use the budget
- **WHEN** a PNG carries 9,000 compressed text chunks whose zlib data is damaged after inflating to 1 MiB
- **THEN** chunks after the budget is used up are listed with the budget reason and the warning `scan_incomplete` is present

#### Scenario: Many unreadable signals
- **WHEN** a PNG carries 9,000 damaged compressed text chunks
- **THEN** `unreadable_signals` holds 100 entries and one final entry that states how many more were not listed (8,900), and the outcome is unchanged

## ADDED Requirements

### Requirement: Listed signals are bounded
The system SHALL list at most 1,000 signals in file order, and SHALL decide the outcome from every signal read. Past that, it SHALL still list an AI claim of each claim strength that the list does not yet show (at most two more), so the outcome and the summary match what was read. When some signals were not listed, the report SHALL carry the warning `signals_not_all_listed`.

#### Scenario: Signals over the listing cap
- **WHEN** an XMP packet carries 5,000 source type values, none of them an AI claim
- **THEN** `signals` holds 1,000 entries, the warning `signals_not_all_listed` is present and the outcome is `metadata_without_ai_claim`

#### Scenario: Claim past the listing cap is still listed
- **WHEN** an XMP packet carries 5,000 source type values and the only AI claim is the last one
- **THEN** the outcome is `ai_claim_in_metadata`, `signals` contains that claim, and the warning `signals_not_all_listed` is present

#### Scenario: Summary matches claims past the cap
- **WHEN** 1,500 non-claim signals come first, then an unsigned XMP claim, then a C2PA claim that is not validated
- **THEN** both claims are listed and the summary says that the manifest signature is not validated

### Requirement: CDATA source types are read
The system SHALL read the text of a CDATA section inside an XMP source type element as part of the value, literally and without reference decoding, so that the same value written plainly or in a CDATA section gives the same signal.

#### Scenario: CDATA claim
- **WHEN** an XMP packet carries `trainedAlgorithmicMedia` as a source type inside a CDATA section
- **THEN** the outcome is `ai_claim_in_metadata`, the same as when the value is written plainly

#### Scenario: CDATA is literal
- **WHEN** a CDATA section in a source type element contains `&amp;`
- **THEN** the value read is the five characters `&amp;`, not an ampersand
