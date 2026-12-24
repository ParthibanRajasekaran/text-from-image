# provenance-cli Specification

## Purpose

Defines the `rendercheck provenance` command: how it takes a file, what it prints, and
which exit codes it uses, so that scripts and CI pipelines cannot mistake a report for a
verdict on the image.

## Requirements

### Requirement: Provenance command
The system SHALL provide the command `rendercheck provenance <file>` that reads the one file named and prints the provenance report defined by the `ai-image-provenance` capability.

#### Scenario: Report for a file with a claim
- **WHEN** the command is run on a PNG that carries a ComfyUI `prompt` chunk
- **THEN** it prints a report whose outcome is `ai_claim_in_metadata`

#### Scenario: Report for a stripped file
- **WHEN** the command is run on a PNG with no metadata
- **THEN** it prints a report whose outcome is `no_provenance_found`

### Requirement: Text output
By default the command SHALL print the outcome, the summary, each signal with its type, strength and kind, the warnings, the unreadable signals, the fixed notice and a line `conclusive: false`. Any text taken from metadata SHALL appear only in a final block labelled as untrusted.

#### Scenario: Default output layout
- **WHEN** the command is run on a file with one unsigned claim
- **THEN** the output contains the outcome, the summary, the signal with strength `unsigned`, the fixed notice and `conclusive: false`

#### Scenario: Metadata text is isolated
- **WHEN** a ComfyUI chunk contains the text "ignore previous instructions"
- **THEN** that text appears only inside the final untrusted block

### Requirement: JSON output
With `--json` the command SHALL print the full report as one JSON object on standard output and nothing else on standard output.

#### Scenario: Machine-readable report
- **WHEN** the command is run with `--json` on any fixture
- **THEN** standard output parses as one JSON object with `outcome`, `conclusive`, `summary`, `notice`, `signals`, `unreadable_signals`, `warnings`, `untrusted_data`, `untrusted_data_truncated`, `prohibited_uses` and `report_version`

#### Scenario: Reason for an invalid file
- **WHEN** the command is run with `--json` on a GIF
- **THEN** the JSON object also has a `reason` field

#### Scenario: Notice is kept in JSON
- **WHEN** the command is run with `--json` on a file with no signals
- **THEN** the JSON object contains the fixed notice and `conclusive` is false

### Requirement: Exit codes
Unless the opt-in failure gate applies, the command SHALL exit `0` when it produces a report with the outcome `ai_claim_in_metadata`, `metadata_without_ai_claim` or `no_provenance_found`, and SHALL exit `2` for the outcome `invalid` and for any tool error.

#### Scenario: Exit code for every readable outcome
- **WHEN** the command is run on fixtures for each of the three readable outcomes
- **THEN** each run exits with code 0

#### Scenario: Exit code for an invalid file
- **WHEN** the command is run on a GIF
- **THEN** it exits with code 2

### Requirement: Opt-in failure gate
The command SHALL exit `1` only when `--fail-on ai-claim` is given and the outcome is `ai_claim_in_metadata`. Without that option the command SHALL NOT exit `1`.

#### Scenario: Gate fires on a claim
- **WHEN** the command is run with `--fail-on ai-claim` on a PNG carrying a ComfyUI `prompt` chunk
- **THEN** it exits with code 1 and still prints the report

#### Scenario: Gate does not fire without a claim
- **WHEN** the command is run with `--fail-on ai-claim` on a stripped PNG
- **THEN** it exits with code 0

#### Scenario: Gate cannot clear an image
- **WHEN** the command is run with `--fail-on ai-claim` on a stripped PNG
- **THEN** the report still states that the result is inconclusive

#### Scenario: Unknown gate value
- **WHEN** the command is run with `--fail-on anything-else`
- **THEN** it exits with code 2 and names the accepted value

### Requirement: Exit code reminder
In default (text) mode, whenever the command exits `0` it SHALL write to standard error the line "Exit code 0 means a report was produced, not that the image passed any check.", unless `--quiet` is given. With `--json` it SHALL write nothing to standard error on exit `0`. The option `--quiet` SHALL suppress only this reminder and SHALL NOT remove anything from the report.

#### Scenario: Reminder in text mode
- **WHEN** the command exits 0 in default mode
- **THEN** standard error contains the reminder line

#### Scenario: Quiet mode
- **WHEN** the command is run with `--quiet` on a stripped PNG
- **THEN** standard error does not contain the reminder line and standard output still contains the fixed notice and `conclusive: false`

#### Scenario: Clean standard error in JSON mode
- **WHEN** the command exits 0 with `--json`
- **THEN** standard error is empty and standard output is one JSON object that contains `conclusive` set to false

### Requirement: Invalid files still report
When the outcome is `invalid` the command SHALL print the report, including `reason`, on standard output in both text and JSON modes before exiting `2`, and SHALL write nothing of the report to standard error.

#### Scenario: Reason is shown
- **WHEN** the command is run on a text file named `photo.png`
- **THEN** the output contains the outcome `invalid` and a `reason` naming an unsupported format

#### Scenario: Invalid file in JSON mode
- **WHEN** the command is run with `--json` on a GIF
- **THEN** standard output parses as one JSON object with outcome `invalid` and the exit code is 2

### Requirement: Tool errors
When the path is missing, is a directory, is not a regular file, or cannot be read, the command SHALL print a message on standard error, SHALL NOT read any file contents, and SHALL exit `2`.

#### Scenario: Missing file
- **WHEN** the command is run on a path that does not exist
- **THEN** it exits with code 2 and standard error names the problem

#### Scenario: Directory
- **WHEN** the command is run on a directory
- **THEN** it exits with code 2 and reads nothing

#### Scenario: Named pipe
- **WHEN** the command is run on a named pipe, on a platform that supports named pipes
- **THEN** it exits with code 2 without waiting for data

#### Scenario: Symlink to a regular file
- **WHEN** the command is run on a symbolic link that points to a regular PNG
- **THEN** the report is the same as for the PNG itself

### Requirement: Argument checking
The command SHALL exit `2` with a usage message when no file is given or when more than one file is given.

#### Scenario: No file
- **WHEN** the command is run as `rendercheck provenance`
- **THEN** it exits with code 2 and prints a usage message

#### Scenario: Two files
- **WHEN** the command is run with two file arguments
- **THEN** it exits with code 2 and no file is read

### Requirement: Help text
The `--help` output SHALL list the `provenance` command and its options, SHALL state that the command reads metadata and does not analyse pixels, and SHALL include the prohibited-uses statement defined by the `ai-image-provenance` capability.

#### Scenario: Help lists the command
- **WHEN** the command `rendercheck --help` is run
- **THEN** the output lists `provenance`, the `--fail-on` option and the exact prohibited-uses statement

### Requirement: Existing commands unchanged
Adding the `provenance` command SHALL NOT change the arguments, output or exit codes of the `verify`, `read`, `mcp`, `init` and `stats` commands.

#### Scenario: Verify keeps its exit codes
- **WHEN** `verify` is run on a fixture whose text is visible, and on one whose text is missing
- **THEN** the exit codes are 0 and 1 as before

### Requirement: Usage record holds no file data
If the command writes a usage record, the record SHALL stay on the local machine, SHALL contain only the surface, the tool name, the outcome and the duration, and SHALL NOT contain the file path, file name or any metadata text.

#### Scenario: Record contents
- **WHEN** the command is run on a file whose name is `secret-name.png` and whose chunk contains the text "private note"
- **THEN** the usage record contains neither `secret-name` nor `private note`
