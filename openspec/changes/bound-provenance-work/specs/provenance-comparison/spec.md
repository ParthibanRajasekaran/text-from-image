## ADDED Requirements

### Requirement: Capped reports are not read as complete
The system SHALL treat a report that carries the warning `signals_not_all_listed` like one that carries `scan_incomplete`, and add `original_scan_incomplete` or `processed_scan_incomplete` for it, so that a comparison of listed signals is not read as a comparison of every signal.

#### Scenario: Report with unlisted signals
- **WHEN** the original's report lists 1,000 signals and has the warning `signals_not_all_listed`
- **THEN** `warnings` contains `original_scan_incomplete`
