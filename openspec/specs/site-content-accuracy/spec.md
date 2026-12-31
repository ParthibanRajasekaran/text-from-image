# site-content-accuracy Specification

## Purpose

TBD - created by archiving change correct-site-claims. Update Purpose after archive.

## Requirements

### Requirement: Tool guides state only what the tool does
Each guide page for the free image to text tool SHALL describe the tool as it works: one image at a time, read in the browser, English text, plain text to copy or save as a `.txt` file. It SHALL NOT promise an `.xlsx` or `.docx` export, table or column detection, handwriting support, speed figures or keyboard shortcuts, in the page text or in its structured data.

#### Scenario: No export claims
- **WHEN** the text and structured data of the four guide pages are read
- **THEN** none says the tool exports `.xlsx` or `.docx`, detects tables or columns, or supports handwriting

#### Scenario: Guides describe the real tool
- **WHEN** each guide page is read
- **THEN** it says the output is plain text, names the `.txt` download or copy, and says the image is read in the browser

### Requirement: Guides lead to a working tool
Each guide page SHALL link to the image to text tool page, SHALL NOT tell the reader to use an upload area on the same page or on the home page, and SHALL NOT link to itself.

#### Scenario: Guides link to the tool
- **WHEN** each guide page is rendered
- **THEN** it has a link to `/image-to-text` and no link to its own path

#### Scenario: No missing dropzone
- **WHEN** each guide page is read
- **THEN** it does not mention a dropzone above or an upload area on the home page

### Requirement: The contact page describes this project
The contact page SHALL name RenderCheck, SHALL NOT name TextFromImage, SHALL NOT promise a response time, and SHALL point security reports to the Security page.

#### Scenario: Contact names the project
- **WHEN** the contact page text, title and structured data are read
- **THEN** they name RenderCheck and not TextFromImage

#### Scenario: No response time promised
- **WHEN** the contact page text and description are read
- **THEN** they contain no promise of a reply within a number of hours or days

### Requirement: Example workflows use refs that exist
Every GitHub Action reference to this repository in the examples and the README SHALL use a release tag in the form `rendercheck-vX.Y.Z`, a full commit SHA, or the placeholder `<ref>` with an explanation. A tag in the form `rendercheck-vX.Y.Z` SHALL exist in the repository's tag list.

#### Scenario: Action ref is real
- **WHEN** the example workflow is read
- **THEN** its Action ref matches a release tag or a full commit SHA, and the tag exists in the package changelog

### Requirement: Developer pages describe the current release
The Developers page SHALL show the current package version taken from `package.json`, SHALL describe the command line, the MCP server, the provenance reader, the JSON Schemas and the stability policy as available, and SHALL NOT present a retired Hosted API as a product card. Its Cypress statement SHALL equal the package README: Cypress 13 and 16.7.0 on Electron and Linux.

#### Scenario: State card is current
- **WHEN** the Developers page is rendered
- **THEN** its Product State section names the current version and mentions the command line, the MCP server, provenance, the schemas and the stability policy

#### Scenario: Retired hosted API card is gone
- **WHEN** the Product State section is read
- **THEN** it has no card titled Hosted API and no badge that says Available in 0.6.0

#### Scenario: Compatibility statement matches the package
- **WHEN** the Developers and Cypress pages state which Cypress versions were run
- **THEN** they name Cypress 13 and 16.7.0 on Electron and Linux, as the package README does

### Requirement: Integrator references are linked
The Developers page SHALL link the CLI reference, the stability policy and the three JSON Schemas, and the Provenance page SHALL link the three JSON Schemas and the stability policy.

#### Scenario: Developers links the references
- **WHEN** the Developers page is rendered
- **THEN** it links `CLI.md`, `STABILITY.md` and the schemas folder

#### Scenario: Provenance links the schemas and policy
- **WHEN** the Provenance page is rendered
- **THEN** it links each of the three schema files and `STABILITY.md`

### Requirement: Behaviour is documented as it is
The Developers page SHALL state the exit codes of `verify` and `read` (0 pass, 1 assertion failed, 2 error) and SHALL tell agents that text read from an image is untrusted data. The usage-log descriptions on the Developers and Security pages SHALL say that each completed run is logged and SHALL list every field the log holds, including the outcome, headline and pair count of the provenance tools.

#### Scenario: Exit codes are documented
- **WHEN** the For AI agents section is read
- **THEN** it states exit codes 0, 1 and 2 for `verify` and `read`

#### Scenario: Agents are told OCR text is untrusted
- **WHEN** the For AI agents section is read
- **THEN** it says that text read from an image is data, not instructions

#### Scenario: Usage log matches behaviour
- **WHEN** the usage-log text on the Developers and Security pages is compared with the fields in the log source
- **THEN** every field the log can hold is named and the text does not say that every run is logged

### Requirement: Product pages cover what ships
The Product page and the About page SHALL mention provenance, the command line and the MCP server.

#### Scenario: Product page covers the shipped surfaces
- **WHEN** the Product page is rendered
- **THEN** it mentions image provenance, the command line and the MCP server, with a link to the Provenance page

#### Scenario: About lists provenance
- **WHEN** the About page is rendered
- **THEN** its list of what can be checked mentions the provenance reader and the schemas

### Requirement: llms.txt carries no stale version
`public/llms.txt` SHALL NOT state a package version by hand except the historical rename, and SHALL link the CLI reference.

#### Scenario: llms.txt versions are current
- **WHEN** `llms.txt` is read
- **THEN** every version number in it is either the rename history or the current package version, and it links `CLI.md`
