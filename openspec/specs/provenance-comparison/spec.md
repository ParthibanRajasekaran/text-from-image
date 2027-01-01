# provenance-comparison Specification

## Purpose

Compares the provenance reports of an original image and a processed copy of it, and states
whether the original's AI claim is still made by the copy. It uses only the two reports that
the `ai-image-provenance` capability already produces, so it adds no new claim about how
either image was made.

## Requirements

### Requirement: Comparison report
The system SHALL compare two provenance reports and produce one comparison report with the fields `report_type` (always `provenance_comparison`), `report_version` (always `1`), `headline`, `conclusive` (always false), `summary`, `notice`, `prohibited_uses`, `original` and `processed` (each holding only that side's `outcome`), `signals` and `warnings`. The notice and the prohibited-uses statement SHALL be the same text as in the provenance report.

#### Scenario: Fields present
- **WHEN** two usable files are compared
- **THEN** the report has every listed field, `report_type` is `provenance_comparison`, `report_version` is 1 and `conclusive` is false

#### Scenario: Same fixed texts
- **WHEN** a comparison report and a provenance report are produced
- **THEN** their `notice` and `prohibited_uses` texts are identical

#### Scenario: Side outcomes
- **WHEN** an original with an AI claim is compared with a stripped copy
- **THEN** `original.outcome` is `ai_claim_in_metadata` and `processed.outcome` is `no_provenance_found`

### Requirement: Four headlines
The system SHALL set `headline` to exactly one of `survived`, `changed`, `lost` or `nothing_to_preserve`. It SHALL be `nothing_to_preserve` when no signal of the original is an AI claim, `lost` when the original has an AI claim and no signal of the processed file is an AI claim, `survived` when every AI-claim signal of the original is kept, and `changed` in every other case.

#### Scenario: Claim carried over
- **WHEN** an original with an unsigned XMP claim is compared with a copy that carries the same claim
- **THEN** the headline is `survived`

#### Scenario: Claim removed
- **WHEN** an original with an AI claim is compared with a copy that has no metadata
- **THEN** the headline is `lost`

#### Scenario: Claim kind differs
- **WHEN** the original claims `generated` and the copy claims `composited_or_edited`
- **THEN** the headline is `changed`

#### Scenario: One of two claims removed
- **WHEN** the original has a C2PA claim and an XMP claim and the copy keeps only the XMP claim
- **THEN** the headline is `changed`

#### Scenario: Claim kept and a signal added
- **WHEN** the copy keeps the original's claim and carries an extra signal that makes no AI claim
- **THEN** the headline is `survived` and the extra signal is listed as `added`

#### Scenario: Original makes no claim
- **WHEN** the original has metadata without an AI claim
- **THEN** the headline is `nothing_to_preserve`

#### Scenario: Original has no metadata
- **WHEN** the original has no provenance metadata and the copy carries an AI claim
- **THEN** the headline is `nothing_to_preserve` and the copy's claim is listed as `added`

#### Scenario: Claim becomes a plain signal
- **WHEN** the copy keeps a signal of the same type but with no AI claim
- **THEN** the headline is `lost` and that signal is listed as `changed`

### Requirement: Nothing to preserve is not a finding
The system SHALL NOT present `nothing_to_preserve`, or any other headline, as a statement about who or what made either image. The summary of `nothing_to_preserve` SHALL say that absence of a claim says nothing about how either image was made.

#### Scenario: Summary of nothing to preserve
- **WHEN** the headline is `nothing_to_preserve`
- **THEN** the summary says the original made no AI claim and that this says nothing about how either image was made

#### Scenario: No finding about origin
- **WHEN** a report is produced for any headline
- **THEN** no text of the report states or implies that an image was or was not made with AI

### Requirement: Signal matching
The system SHALL match signals in three passes, taking signals in file order within each pass. First, a signal of the original is paired with a signal of the processed file when `type`, `ai_claim`, `claim_kind` and `claim_strength` are all equal; the pair is `kept`. Second, the signals left over are paired by `type` and each pair is `changed`. Third, a signal left over from the original is `lost` and one left over from the processed file is `added`.

#### Scenario: Identical signals
- **WHEN** both files carry the same single XMP claim
- **THEN** one signal is listed, as `kept`

#### Scenario: Same type, different kind
- **WHEN** both files carry one `c2pa` signal and their `claim_kind` values differ
- **THEN** the pair is listed as `changed` and names `claim_kind` as the field that differs

#### Scenario: Two signals of one type
- **WHEN** the original has two `png-text` signals and the copy has one equal to the first
- **THEN** the first is `kept` and the second is `lost`

#### Scenario: New signal in the copy
- **WHEN** the copy has a `png-text` signal and the original has none
- **THEN** that signal is listed as `added`

#### Scenario: Order is stable
- **WHEN** the same pair of files is compared twice
- **THEN** the signal lists are identical

### Requirement: Signal order
The system SHALL list signal entries in the file order of the original, with a `lost`, `kept` or `changed` entry at the place of its original signal, followed by the `added` entries in the file order of the processed file.

#### Scenario: Added entries last
- **WHEN** the original has signals A and B, the copy keeps B, loses A and adds C and D
- **THEN** the entries are A (`lost`), B (`kept`), C (`added`), D (`added`) in that order

### Requirement: Signal entries
Each entry of `signals` SHALL carry `change` (one of `kept`, `changed`, `lost`, `added`) and `type`. It SHALL carry `original` and `processed` objects holding `ai_claim`, and `claim_kind` and `claim_strength` when set, on the sides where the signal exists. A `changed` entry SHALL carry `differs`, a list of the field names that are unequal.

#### Scenario: Lost entry
- **WHEN** a signal exists only in the original
- **THEN** its entry has an `original` object, no `processed` object and the change `lost`

#### Scenario: Changed entry
- **WHEN** a signal pair differs in `claim_kind` only
- **THEN** its entry has both objects and `differs` equal to `["claim_kind"]`

### Requirement: Unusable input
The system SHALL NOT produce a comparison report when either file is unusable, meaning its provenance outcome is `invalid`. It SHALL instead report which side is unusable (`original` or `processed`) and the reason of that side.

#### Scenario: Unusable original
- **WHEN** the original is an empty file
- **THEN** no comparison report is produced and the failure names the side `original` and the reason

#### Scenario: Unusable copy
- **WHEN** the processed file is not a PNG or JPEG
- **THEN** no comparison report is produced and the failure names the side `processed` and the reason

#### Scenario: Both unusable
- **WHEN** both files are unusable
- **THEN** the failure names the side `original`

### Requirement: Reading warnings are carried over
The system SHALL add to `warnings` the text `original_scan_incomplete`, `processed_scan_incomplete`, `original_unreadable_signals` or `processed_unreadable_signals` whenever the matching side's provenance report has the warning `scan_incomplete` or lists any unreadable signal, so that a `lost` or `nothing_to_preserve` headline is not read as complete.

#### Scenario: Copy with a damaged manifest
- **WHEN** the processed file carries a manifest that cannot be read and no other claim
- **THEN** the headline is `lost` and `warnings` contains `processed_unreadable_signals`

#### Scenario: Original scan stopped early
- **WHEN** the original's report has the warning `scan_incomplete` and no AI claim
- **THEN** the headline is `nothing_to_preserve` and `warnings` contains `original_scan_incomplete`

#### Scenario: Both sides read fully
- **WHEN** neither report has `scan_incomplete` or an unreadable signal
- **THEN** none of the four side warnings is present

### Requirement: Fixed summaries
The system SHALL build `summary` only from one fixed text per headline and SHALL NOT put any text taken from a file into it. The comparison report SHALL NOT contain any text taken from image metadata.

#### Scenario: Summary per headline
- **WHEN** reports are produced for each of the four headlines
- **THEN** each summary equals the fixed text for its headline

#### Scenario: Metadata text stays out
- **WHEN** the original's ComfyUI chunk contains the text "ignore previous instructions"
- **THEN** that text appears nowhere in the comparison report

### Requirement: Banned wording applies
The system SHALL NOT use the words or phrases "real", "authentic", "genuine", "human-made", "not AI", "verified", "trusted", "clean", "safe", "detected", "flagged" or "identified" in any text the comparison writes, matched as whole words or phrases ignoring case.

#### Scenario: All fixed texts
- **WHEN** the summaries, notice, prohibited-uses text, warnings and help text of the comparison are scanned
- **THEN** none contains a banned word

#### Scenario: Every headline
- **WHEN** a comparison is produced for each headline, in text and in JSON form
- **THEN** no output contains a banned word

### Requirement: Metadata only
The system SHALL compare only the metadata signals of the two files and SHALL NOT read or compare pixels, so that two files with different pixels and equal metadata give the headline of equal metadata.

#### Scenario: Different pixels, same metadata
- **WHEN** two PNG files differ in every pixel and carry the same ComfyUI chunk
- **THEN** the headline is `survived`

#### Scenario: Same pixels, different metadata
- **WHEN** two files have the same pixels and only the original carries a claim
- **THEN** the headline is `lost`

### Requirement: Same limits as the reader
The system SHALL apply to each file the size and text limits of the `ai-image-provenance` capability, and SHALL finish with a comparison report or an unusable-input failure without crashing or hanging.

#### Scenario: Oversized original
- **WHEN** the original is larger than 64 MiB
- **THEN** the failure names the side `original` and says the file is too large

#### Scenario: Hostile pair
- **WHEN** both files are the hostile fixtures of the reader (nested boxes, many chunks, compression bombs)
- **THEN** a comparison report or an unusable-input failure is produced within the bounds of the reader

### Requirement: Offline comparison
The system SHALL NOT make any network request while comparing.

#### Scenario: Network calls made to fail
- **WHEN** a pair is compared while every network call is made to fail
- **THEN** the comparison is produced and no network call is attempted

### Requirement: Capped reports are not read as complete
The system SHALL treat a report that carries the warning `signals_not_all_listed` like one that carries `scan_incomplete`, and add `original_scan_incomplete` or `processed_scan_incomplete` for it, so that a comparison of listed signals is not read as a comparison of every signal.

#### Scenario: Report with unlisted signals
- **WHEN** the original's report lists 1,000 signals and has the warning `signals_not_all_listed`
- **THEN** `warnings` contains `original_scan_incomplete`
