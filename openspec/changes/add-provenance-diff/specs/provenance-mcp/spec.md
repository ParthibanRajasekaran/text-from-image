# provenance-mcp Delta

## ADDED Requirements

### Requirement: Comparison tool
The MCP server SHALL provide a tool named `compare_provenance` that returns the comparison report defined by the `provenance-comparison` capability for one original image and one processed image. It SHALL NOT accept directories.

#### Scenario: Comparison tool is listed
- **WHEN** a client lists the tools of the server
- **THEN** the list includes `compare_provenance`, `check_provenance`, `verify_text` and `read_text`

#### Scenario: Report for a lost claim
- **WHEN** a client calls `compare_provenance` with the path of a PNG that carries a ComfyUI `prompt` chunk and the path of a stripped copy
- **THEN** the result contains a comparison report whose headline is `lost`

#### Scenario: Directory refused
- **WHEN** a client passes the path of a directory as `original_path`
- **THEN** the call fails with an error and nothing is read

### Requirement: Two image inputs
The tool SHALL take, for each side, exactly one of `original_path` or `original_base64` and exactly one of `processed_path` or `processed_base64`, and SHALL accept any mix of the two forms. It SHALL apply to each side the path and base64 rules of the `check_provenance` tool, including the size limits and the error messages that do not reveal file contents.

#### Scenario: Both by path
- **WHEN** both sides are given as paths
- **THEN** a comparison report is returned

#### Scenario: Mixed forms
- **WHEN** the original is given as a path and the processed image as base64
- **THEN** a comparison report is returned

#### Scenario: Side missing
- **WHEN** neither `processed_path` nor `processed_base64` is given
- **THEN** the call fails with an error that names the processed side

#### Scenario: Side given twice
- **WHEN** both `original_path` and `original_base64` are given
- **THEN** the call fails with an error that names the original side

#### Scenario: Comparison oversized base64
- **WHEN** `processed_base64` is longer than the base64 limit of `check_provenance`
- **THEN** the call fails with an error and the string is not decoded

### Requirement: Unusable side is a call error
The tool SHALL end the call with an error, and SHALL NOT return a comparison report, when either image is unusable. The error text SHALL name the side (`original` or `processed`) and the reason, and SHALL NOT contain file contents or metadata text.

#### Scenario: Unusable original
- **WHEN** the original is an empty file
- **THEN** the call returns an error whose text names the side `original`

#### Scenario: Unusable processed image
- **WHEN** the processed image is not a PNG or JPEG
- **THEN** the call returns an error whose text names the side `processed`

#### Scenario: Error text has no file data
- **WHEN** an unusable file contains the text "private note"
- **THEN** the error text does not contain "private note"

### Requirement: Comparison result format
The tool SHALL return the comparison report as one JSON object, as structured content and as one text block with the same content, and SHALL NOT mark the result as an error when a report is produced, whatever the headline.

#### Scenario: Lost is not an error
- **WHEN** the headline is `lost`
- **THEN** the result is not marked as an error

#### Scenario: Structured and text agree
- **WHEN** a report is returned
- **THEN** the structured content equals the JSON parsed from the text block

### Requirement: Comparison description states limits
The description of `compare_provenance` SHALL state that it compares metadata only and does not analyse pixels, that signatures are not validated, that each headline is about metadata and says nothing about how either image was made, that `nothing_to_preserve` is not a statement that an image is human-made, and SHALL include the fixed notice and the prohibited-uses statement.

#### Scenario: Comparison description content
- **WHEN** a client reads the tool description
- **THEN** it states the metadata-only limit, the no-signature-validation limit, the meaning of `nothing_to_preserve`, the notice and the prohibited-uses statement

#### Scenario: Comparison description wording
- **WHEN** the description is scanned
- **THEN** it contains no banned word

### Requirement: Comparison usage record holds no image data
If the tool writes a usage record, the record SHALL stay on the local machine and SHALL contain only the surface, the tool name `compare_provenance`, the headline and the duration, and SHALL NOT contain any path or metadata text.

#### Scenario: Comparison record contents
- **WHEN** the tool is called with a path whose file name is `secret-name.png` and metadata containing "private note"
- **THEN** the usage record contains neither `secret-name` nor `private note`

### Requirement: Schemas of the earlier tools unchanged
Adding `compare_provenance` SHALL NOT change the names, input schemas or results of `verify_text`, `read_text` and `check_provenance`.

#### Scenario: Earlier tool schemas
- **WHEN** the input schemas of the three earlier tools are compared before and after the change
- **THEN** they are identical
