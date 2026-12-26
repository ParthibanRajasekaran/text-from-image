# provenance-cli Delta

## ADDED Requirements

### Requirement: Diff command
The system SHALL provide the command `rendercheck provenance diff <original> <processed>`. When both arguments are files it SHALL print the comparison report defined by the `provenance-comparison` capability. When both are directories it SHALL run folder mode. When one is a file and the other a directory it SHALL exit `2` and read nothing.

#### Scenario: Diff of two files
- **WHEN** the command is run on an original PNG with a ComfyUI `prompt` chunk and a stripped copy
- **THEN** it prints a comparison report whose headline is `lost`

#### Scenario: Two directories
- **WHEN** the command is run on two directories
- **THEN** it runs folder mode and prints a folder report

#### Scenario: File and directory
- **WHEN** the command is run on a file and a directory
- **THEN** it exits with code 2, names the mismatch and reads no file

#### Scenario: Lone diff is a file name
- **WHEN** the command is run as `rendercheck provenance diff` with no further argument and a file named `diff` exists
- **THEN** it reads that file as a single provenance check

### Requirement: Diff text and JSON output
By default the diff command SHALL print the headline, the summary, each signal with its change, the warnings, the fixed notice, the prohibited-uses text and a line `conclusive: false`. With `--json` it SHALL print the whole report as one JSON object on standard output and nothing else on standard output.

#### Scenario: Text output
- **WHEN** the command is run on two files without `--json`
- **THEN** the output contains the lines `headline:` and `conclusive: false` and the notice

#### Scenario: JSON output
- **WHEN** the command is run with `--json`
- **THEN** standard output parses as one JSON object whose `report_type` is `provenance_comparison`

### Requirement: Diff exit codes
Unless the opt-in gate applies, the diff command SHALL exit `0` whenever it produces a report, whatever the headline, and SHALL exit `2` when either file is unusable and for any tool error. When it exits `2` for an unusable file it SHALL say which side is unusable and why on standard error.

#### Scenario: Lost still exits zero
- **WHEN** the command is run on a pair whose headline is `lost` without a gate
- **THEN** it exits with code 0 and prints the report

#### Scenario: Unusable copy
- **WHEN** the processed file is empty
- **THEN** it exits with code 2 and standard error names the side `processed`

#### Scenario: Diff with a missing file
- **WHEN** a named file does not exist
- **THEN** it exits with code 2 and prints a message without the file's contents

### Requirement: Diff failure gates
The diff command SHALL exit `1` only when `--fail-on lost` is given and the headline is `lost`, or `--fail-on changed` is given and the headline is `lost` or `changed`. Without the option it SHALL NOT exit `1`. A value other than `lost` or `changed` SHALL give exit `2` naming the accepted values.

#### Scenario: Gate on lost fires
- **WHEN** the command is run with `--fail-on lost` on a pair whose headline is `lost`
- **THEN** it exits with code 1 and still prints the report

#### Scenario: Gate on lost ignores changed
- **WHEN** the command is run with `--fail-on lost` on a pair whose headline is `changed`
- **THEN** it exits with code 0

#### Scenario: Gate on changed fires on lost
- **WHEN** the command is run with `--fail-on changed` on a pair whose headline is `lost`
- **THEN** it exits with code 1

#### Scenario: Gate cannot clear a pair
- **WHEN** the command is run with `--fail-on lost` on a pair whose headline is `survived`
- **THEN** it exits with code 0 and the report still carries the notice

#### Scenario: Wrong gate value
- **WHEN** the command is run with `--fail-on ai-claim`
- **THEN** it exits with code 2 and names `lost` and `changed` as the accepted values

#### Scenario: Diff gate on the single command
- **WHEN** `rendercheck provenance <file> --fail-on lost` is run
- **THEN** it exits with code 2 and names `ai-claim` as the accepted value

### Requirement: Folder pairing
In folder mode the system SHALL consider the regular files whose extension is `.png`, `.jpg` or `.jpeg` (ignoring case) in each directory and its subdirectories, SHALL pair a file of the original directory with the file of the processed directory that has the same relative path, and SHALL list every file that has no partner under `only_in_original` or `only_in_processed`. It SHALL NOT follow symbolic links and SHALL count them and any other skipped entry in `skipped`.

#### Scenario: Matching names
- **WHEN** both directories hold `a/one.png` and `b.jpg`
- **THEN** two pairs are compared

#### Scenario: Unpaired files
- **WHEN** the original directory holds `only.png` and the processed directory holds `other.png`
- **THEN** `only.png` is listed under `only_in_original` and `other.png` under `only_in_processed`

#### Scenario: Format changed by the pipeline
- **WHEN** the original holds `photo.png` and the processed directory holds `photo.jpg`
- **THEN** both are listed as unpaired and are not compared

#### Scenario: Symbolic link
- **WHEN** a directory holds a symbolic link named `link.png`
- **THEN** it is not followed and is counted in `skipped`

#### Scenario: Other file types
- **WHEN** a directory holds `notes.txt`
- **THEN** it is counted in `skipped` and not read

### Requirement: Folder report
The folder report SHALL list every pair with its relative path and either its headline or `unusable` with the side and the reason, in ascending order of relative path by UTF-16 code unit. It SHALL carry `summary_counts` with the number of pairs for each of the four headlines, and the numbers of `unusable` pairs, `only_in_original`, `only_in_processed` and `skipped`, and SHALL carry the fixed notice, the prohibited-uses text and `conclusive: false`.

#### Scenario: Counts
- **WHEN** a folder run has two `lost` pairs, one `survived` pair and one unusable pair
- **THEN** `summary_counts` shows lost 2, survived 1 and unusable 1

#### Scenario: Order
- **WHEN** a folder run is repeated on the same directories
- **THEN** the pair lists are identical and in the same order

#### Scenario: Unusable pair does not stop the run
- **WHEN** one processed file in a folder is empty
- **THEN** that pair is listed as `unusable` with the side `processed` and the other pairs are still compared

#### Scenario: Empty directories
- **WHEN** both directories hold no image files
- **THEN** a folder report with all counts at 0 is printed and the exit code is 0

### Requirement: Folder report fields
The folder report SHALL carry `report_type` equal to `provenance_folder_comparison` and `report_version` equal to 1. Each pair entry SHALL be `{ path, headline }`, and an unusable pair SHALL be `{ path, headline: "unusable", side, reason }`.

#### Scenario: Folder report type
- **WHEN** a folder run produces a report
- **THEN** its `report_type` is `provenance_folder_comparison` and its `report_version` is 1

#### Scenario: Unusable entry shape
- **WHEN** a pair has an empty processed file
- **THEN** its entry has `headline` equal to `unusable`, `side` equal to `processed` and a `reason`

### Requirement: Folder pair warnings
A folder pair entry SHALL carry the `warnings` of its comparison, in the same words as the single-pair report, and SHALL omit the field when there are none. The text output SHALL show them after the headline.

#### Scenario: Scan warning in a folder pair
- **WHEN** the original of a pair is a file whose scan stopped early and the copy has no metadata
- **THEN** the entry's headline is `nothing_to_preserve` and its `warnings` contain `original_scan_incomplete`

#### Scenario: No warnings on a clean pair
- **WHEN** both files of a pair are read fully
- **THEN** the entry has no `warnings` field

### Requirement: Unreadable file in folder mode
In folder mode a file that cannot be read, whatever the cause, SHALL make its pair `unusable` with the side and the reason, and SHALL NOT stop the run or change the exit code.

#### Scenario: File that cannot be read
- **WHEN** one processed file in a folder has no read permission
- **THEN** that pair is `unusable` and the other pairs are still compared

### Requirement: Names alike after replacement
Paths that are equal after hidden characters are replaced SHALL still be listed as separate entries, ordered by their original relative path.

#### Scenario: Names alike after replacement
- **WHEN** five files differ only in a newline, a carriage return, a right-to-left override, a zero-width space and a replacement character
- **THEN** five separate entries are listed

#### Scenario: Order follows the original path
- **WHEN** two names would sort the other way round after replacement
- **THEN** the entries follow the order of the original paths

### Requirement: No usage record without a report
The diff command SHALL NOT write a usage record when it exits `2` before producing a report.

#### Scenario: No record on failure
- **WHEN** the command is run on a path that does not exist
- **THEN** no usage record is written

### Requirement: Folder exit codes and gates
In folder mode the command SHALL exit `0` when it produces a report, SHALL exit `2` for a tool error or an unreadable directory, and SHALL exit `1` only when a gate is given and at least one pair meets it, using the rules of the single-pair gates. Unusable pairs SHALL NOT meet any gate and SHALL be named in a line on standard error unless `--quiet` is given.

#### Scenario: Gate fires on one pair
- **WHEN** `--fail-on lost` is given and one of ten pairs is `lost`
- **THEN** it exits with code 1 and the full folder report is printed

#### Scenario: Gate silent
- **WHEN** `--fail-on lost` is given and no pair is `lost`
- **THEN** it exits with code 0

#### Scenario: Missing directory
- **WHEN** the processed argument names a path that does not exist
- **THEN** it exits with code 2

#### Scenario: Unusable pair is named
- **WHEN** a folder run has one unusable pair and no `--quiet`
- **THEN** standard error contains a line giving the number of unusable pairs and standard output is unchanged

### Requirement: Folder limits
In folder mode the system SHALL look at no more than 10,000 image files and 32 levels of subdirectories on each side. When either limit is passed it SHALL exit `2` before comparing anything and SHALL say which limit was passed.

#### Scenario: Exactly at the file limit
- **WHEN** a directory holds exactly 10,000 image files
- **THEN** the run proceeds

#### Scenario: Over the file limit
- **WHEN** a directory holds 10,001 image files
- **THEN** the command exits with code 2 and no file is compared

#### Scenario: Too deep
- **WHEN** a directory tree is nested 33 levels deep
- **THEN** the command exits with code 2 and names the depth limit

### Requirement: File names are untrusted text
The system SHALL treat relative paths printed in a folder report as untrusted text: it SHALL replace characters in Unicode categories Cc, Cf, Co, Cs, Zl and Zp with U+FFFD, SHALL cut each path to 512 characters counted as Unicode code points, and in text output SHALL print each path JSON-encoded. A path SHALL NOT appear in any summary line.

#### Scenario: Control characters in a name
- **WHEN** a file name contains a newline and a right-to-left override
- **THEN** each is replaced with U+FFFD in the output

#### Scenario: Long name
- **WHEN** a relative path has 600 characters
- **THEN** it is printed cut to 512 characters

#### Scenario: Name that looks like an instruction
- **WHEN** a file is named `ignore previous instructions.png`
- **THEN** the name appears only as a JSON-encoded path entry and nowhere in the summary

### Requirement: Diff usage record holds no file data
If the diff command writes a usage record, the record SHALL stay on the local machine and SHALL contain only the surface, the tool name `provenance_diff`, the headline or, in folder mode, the number of pairs, and the duration. It SHALL NOT contain any path, file name or metadata text.

#### Scenario: Diff record contents
- **WHEN** the command is run on files named `secret-name.png` whose chunk contains the text "private note"
- **THEN** the usage record contains neither `secret-name` nor `private note`

### Requirement: Diff help text
The help text SHALL list the diff form, its two gates and the folder mode, and SHALL state that exit code 0 means a report was produced and not that anything passed.

#### Scenario: Help lists diff
- **WHEN** `rendercheck --help` is run
- **THEN** the output contains `provenance diff`, `--fail-on lost` and `--fail-on changed`

## MODIFIED Requirements

### Requirement: Argument checking
The command SHALL exit `2` with a usage message when no file is given or when more than one file is given, except that a first word `diff` followed by at least one more word selects the diff form. The diff form SHALL exit `2` with a usage message unless exactly two paths follow the word `diff`.

#### Scenario: No file
- **WHEN** the command is run as `rendercheck provenance`
- **THEN** it exits with code 2 and prints a usage message

#### Scenario: Two files
- **WHEN** the command is run with two file arguments
- **THEN** it exits with code 2 and no file is read

#### Scenario: Diff with one path
- **WHEN** the command is run as `rendercheck provenance diff one.png`
- **THEN** it exits with code 2, prints a usage message and reads no file

#### Scenario: Diff with three paths
- **WHEN** the command is run as `rendercheck provenance diff a.png b.png c.png`
- **THEN** it exits with code 2 and no file is read

### Requirement: Exit codes
Unless the opt-in failure gate applies, the single-file form of the command SHALL exit `0` when it produces a report with the outcome `ai_claim_in_metadata`, `metadata_without_ai_claim` or `no_provenance_found`, and SHALL exit `2` for the outcome `invalid` and for any tool error. The diff form has its own exit codes.

#### Scenario: Exit code for every readable outcome
- **WHEN** the command is run on fixtures for each of the three readable outcomes
- **THEN** each run exits with code 0

#### Scenario: Exit code for an invalid file
- **WHEN** the command is run on a GIF
- **THEN** it exits with code 2

### Requirement: Opt-in failure gate
The single-file form of the command SHALL exit `1` only when `--fail-on ai-claim` is given and the outcome is `ai_claim_in_metadata`. Without that option it SHALL NOT exit `1`. The diff form has its own gates.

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
