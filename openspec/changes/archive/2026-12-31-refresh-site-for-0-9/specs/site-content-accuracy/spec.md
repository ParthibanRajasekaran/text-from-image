## ADDED Requirements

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
