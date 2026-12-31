## ADDED Requirements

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
