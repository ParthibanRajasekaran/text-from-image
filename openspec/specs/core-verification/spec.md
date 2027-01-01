# core-verification Specification

## Purpose

TBD - created by archiving change harden-core-verification. Update Purpose after archive.

## Requirements

### Requirement: Bad input is an error, never a crash
`verifyText`, `recognize`, `rendercheck verify`, `rendercheck read` and the MCP tools `verify_text` and `read_text` SHALL treat a file that is empty, truncated, corrupt, not a PNG or JPEG, or not a regular file as an error. The library SHALL reject with a message that starts with `RenderCheck:`, the CLI SHALL print one line and exit with code 2, and the MCP server SHALL return an error result and keep serving later calls.

#### Scenario: Corrupt image is exit 2
- **WHEN** `rendercheck read` or `rendercheck verify` is run on a zero-byte file, a truncated PNG or a GIF header
- **THEN** it prints one line without a stack trace and exits with code 2

#### Scenario: MCP survives bad input
- **WHEN** `read_text` or `verify_text` is called with a corrupt file or invalid base64
- **THEN** the result is an error and a following `tools/list` call still succeeds

### Requirement: One validated image loader
The CLI and the MCP tools SHALL load images through the same loader as the provenance reader: regular files only, a size limit, base64 validated, and a data URL accepted with media type parameters before `;base64,`. Giving both a path and base64 data SHALL be an error.

#### Scenario: Both inputs rejected
- **WHEN** `verify_text` is called with both `image_path` and `image_base64`
- **THEN** the result is an error that says to give one

#### Scenario: Data URL with a parameter
- **WHEN** `image_base64` is `data:image/png;charset=utf-8;base64,` followed by a valid PNG
- **THEN** the image is read normally

#### Scenario: Non-regular file
- **WHEN** the path is a directory or a named pipe
- **THEN** the result is an error and nothing blocks or reads without limit

### Requirement: Options are validated
Numeric options SHALL be finite numbers in range: `minConfidence` from 0 to 100, `minContrastRatio` from 1 to 21, and region values finite with a positive width and height. An invalid value SHALL throw in the library and exit with code 2 in the CLI, naming the option. A region SHALL be intersected with the image, and a region fully outside the image SHALL be an error.

#### Scenario: Bad threshold is exit 2
- **WHEN** `rendercheck verify` is run with `--min-confidence abc`, `--min-contrast 4,5` or `--min-confidence 500`
- **THEN** it exits with code 2 and names the option

#### Scenario: Oversize region is clamped
- **WHEN** a region larger than the image is given for an image that passes without a region
- **THEN** the result is the same as without a region

#### Scenario: Outside region is an error
- **WHEN** a region lies fully outside the image
- **THEN** the library rejects and the CLI exits with code 2 with a message that gives the image size

### Requirement: Absence checks look only for presence
`.not.toShowText` and its Cypress and library equivalents SHALL pass only when the text is not found in the pixels. A confidence, contrast or DOM check SHALL NOT make an absence assertion pass while the text is shown. When the target element is hidden, zero-size or missing, an absence assertion SHALL pass without waiting for the test timeout.

#### Scenario: Faint text still counts as shown
- **WHEN** `.not.toShowText` is asserted for text that is on screen with contrast below `minContrastRatio`
- **THEN** the assertion fails and the message says the text is shown

#### Scenario: Hidden element passes absence
- **WHEN** `.not.toShowText` is asserted on a locator whose element is missing or hidden
- **THEN** the assertion passes before the test timeout

### Requirement: Missing language data is a message
When the language data for `lang` is not in `langPath`, the library SHALL reject with a message that names the language and the directory, and SHALL NOT terminate the process.

#### Scenario: Missing traineddata
- **WHEN** `lang` is `jpn` and `langPath` has no `jpn.traineddata.gz`
- **THEN** the call rejects with a message naming `jpn` and the directory, and the process keeps running

### Requirement: Piped output is complete
The CLI SHALL write all of its standard output before the process ends, whether stdout is a terminal, a file or a pipe, and the exit code SHALL be unchanged.

#### Scenario: Large output through a pipe
- **WHEN** a command whose output is larger than 64 KiB is piped to another program
- **THEN** the other program receives every byte

### Requirement: Failure analysis is bounded
Explaining a mismatch SHALL take bounded time and memory however long the texts are. A text pair too long for an exact character diff SHALL get an approximate diff that says it is approximate, and the verdict SHALL NOT depend on the diff.

#### Scenario: Long mismatch stays bounded
- **WHEN** two different texts of 16,000 characters each are compared
- **THEN** the comparison finishes in under five seconds and the verdict is a mismatch

### Requirement: One error prefix
A command line error SHALL start with `rendercheck: ` once and SHALL NOT repeat the product name inside the message.

#### Scenario: Single prefix
- **WHEN** the command line fails because the image is empty or an option is invalid
- **THEN** the message on standard error starts with `rendercheck: ` and does not contain `RenderCheck:`

### Requirement: Image dimensions are bounded
An image whose header declares more than 100 million pixels SHALL be rejected before any pixel is decoded, whatever its file size. The library SHALL reject with a `RenderCheck:` message that gives the declared size and the limit, the command line SHALL exit with code 2, and the MCP tools SHALL return an error result.

#### Scenario: Huge dimensions are an error
- **WHEN** a PNG or JPEG file a few kilobytes long declares 30000 by 30000 pixels and `rendercheck read` or `rendercheck verify` is run on it
- **THEN** the command prints one line that names the size and the limit, uses little memory and exits with code 2

### Requirement: Every command line failure is exit code 2
Whatever is thrown or rejected inside the command line, including a value that is not an `Error`, SHALL end in one line on standard error and exit code 2, never in an unhandled exception or exit code 1.

#### Scenario: Odd rejections are exit 2
- **WHEN** the work of a command rejects with a value that is not an `Error`
- **THEN** the command prints one line and exits with code 2

### Requirement: Numbers are matched whole
A match SHALL be a substring match that is not a piece of a longer number. A digit, a decimal or thousands separator followed by a digit, or the minus sign of a negative number next to the match SHALL make it a different number, except that a minus sign after a letter or a digit (a date, a hyphenated word) is not a sign. Digits are all Unicode decimal digits. The rule SHALL apply to every assertion path, to the choice of the best line and to the currency and date explanations.

#### Scenario: Longer number is not a match
- **WHEN** the expected text is `$14.00`, `1.234,50 €`, `Total: $14`, `234.50`, `1,234`, `14.00` or `5` and the screen shows `$14.001`, `11.234,50 €`, `Total: $14.99`, `1,234.50`, `1,234,567`, `-14.00` or `(-5)`
- **THEN** the text is not found, and the same holds for digits outside the ASCII range

#### Scenario: Substring still matches
- **WHEN** the expected text is `Total: $14.00` and the screen shows `Total: $14.00 USD`, or the expected text is `$14` and the screen shows `The price is $14.`, or the expected text is `03-04` and the screen shows `2026-03-04`
- **THEN** the text is found, and a later whole occurrence is found even when an earlier one is part of a longer number

#### Scenario: Currency helper uses the boundary
- **WHEN** the expected text produced for 14 US dollars is checked against `$14.001`
- **THEN** it is not found, and it is found against `$14.00`

### Requirement: The DOM comparison is a substring test
The comparison of the expected text with the DOM text SHALL stay a plain substring test, because inline elements can make `innerText` differ from what is on the screen.

#### Scenario: DOM check stays a substring test
- **WHEN** the DOM text contains the expected text as a piece of a longer string and the pixels show the expected text
- **THEN** the assertion passes, and it fails with DOM_MISMATCH when the DOM text does not contain the expected text at all

### Requirement: Confidence and contrast come from the matched words
The confidence of a match SHALL be the mean confidence of the words that make up the matched text, and the contrast SHALL be measured on those words. When those words cannot be located in the line, the whole line SHALL be used.

#### Scenario: Icons on the line do not lower confidence
- **WHEN** the line holds two low-confidence icon words and the words of `Total: $14.00` read with high confidence
- **THEN** the reported confidence is the mean of the matched words, whatever the order the words are listed in, and the line holding the whole number is the line used

#### Scenario: Contrast uses the matched words
- **WHEN** the same line is evaluated
- **THEN** the words handed to the contrast measurement are exactly the matched words

### Requirement: A contrast failure says how it was measured
A failure caused by the contrast threshold SHALL say that the ratio is measured from the rendered pixels and that small or thin text can read lower than its CSS colours.

#### Scenario: Contrast failure explains the measurement
- **WHEN** an assertion fails because the contrast is below `minContrastRatio`
- **THEN** its message includes the sentence that the ratio is measured from the rendered pixels
