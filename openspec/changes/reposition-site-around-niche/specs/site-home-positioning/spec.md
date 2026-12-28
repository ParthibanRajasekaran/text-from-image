## ADDED Requirements

### Requirement: Two proofs in the hero
The home hero SHALL give UI text verification and image provenance equal billing. Above the first scroll at 1440 and 375 pixels it SHALL show one failing text assertion (expected text, text read) and one provenance report whose outcome is `ai_claim_in_metadata` and whose `conclusive` field is `false`. The provenance report text SHALL be the same sample output that the Provenance page shows, which a package test regenerates, and not a hand-typed copy.

#### Scenario: Hero names both products
- **WHEN** the home hero is rendered
- **THEN** its heading and its supporting line mention both what a screen shows and what an image file claims

#### Scenario: Hero shows a failing assertion
- **WHEN** the home hero is rendered
- **THEN** it shows an expected string and a different string that was read, labelled as a synthetic example

#### Scenario: Hero shows a real provenance report
- **WHEN** the home hero is rendered
- **THEN** it shows `outcome: ai_claim_in_metadata` and `conclusive: false`, and the lines match the sample report used by the Provenance page

### Requirement: Calls to action
The hero SHALL offer exactly two calls to action: Read the docs, linking to the Developers page, and Try the CLI, showing and copying `npx @rendercheck/sdk provenance photo.png`. The header SHALL keep the install control. The home page SHALL NOT offer a call to action for the browser OCR tool.

#### Scenario: Hero calls to action
- **WHEN** the home hero is rendered
- **THEN** the calls to action are Read the docs and Try the CLI, and the CLI command is the exact string `npx @rendercheck/sdk provenance photo.png`

#### Scenario: No browser tool on the home page
- **WHEN** the home page is rendered
- **THEN** it contains no file upload control, no `ocr-tool` anchor and no text offering to try the browser OCR

### Requirement: Built for pipelines
The home page SHALL have a Built for pipelines section that states the CI gate (`--fail-on`, with exit code 0 for any report, 1 only when `--fail-on` matches and 2 for an invalid file or a tool error), the MCP server, the published JSON Schemas and the stability policy, and SHALL link to the Developers page and the Provenance page. Every fact in it SHALL match the package: the flags, exit codes, tool names and schema file names exist in the shipped SDK.

#### Scenario: Pipelines section content
- **WHEN** the Built for pipelines section is rendered
- **THEN** it names `--fail-on`, the three exit codes, the MCP server, the JSON Schemas and the stability policy, with links to `/developers` and `/provenance`

#### Scenario: Pipelines facts match the package
- **WHEN** the flags, MCP tool names and schema file names in the section are compared with the package
- **THEN** each one exists in `packages/rendercheck`

### Requirement: Proof a visitor can check
The home proof section SHALL list only facts that a visitor can check and SHALL give each one a place to check it: signed build attestations on the npm release, the MIT licence, the published JSON Schemas, and that the SDK makes no network calls. It SHALL NOT claim that images never leave the browser, SHALL NOT show logos, testimonials, download counts, star counts or customer counts, and SHALL NOT use the words trusted by.

#### Scenario: Proof items are checkable
- **WHEN** the proof section is rendered
- **THEN** each item has a link to the npm package, the licence, the schemas folder or the stability policy

#### Scenario: Build attestation claim is backed
- **WHEN** the proof section claims signed build attestations
- **THEN** the release workflow publishes with a provenance statement and the npm package page for the latest version carries it

#### Scenario: No browser-only or adoption claims
- **WHEN** the home page text is scanned
- **THEN** it contains none of the phrases: never leave the browser, bytes uploaded, trusted by, customers, and no number followed by downloads, stars, users or installs

### Requirement: What it will not claim
The home page SHALL show a strip that states the provenance limits in plain words: it reads metadata only, it has no pixel classifier, it does not validate signatures, it never says an image is not AI, it reports one of four outcomes, and `conclusive` is always false. The strip SHALL link to the Provenance page.

#### Scenario: Limits strip content
- **WHEN** the strip is rendered
- **THEN** it states metadata only, no pixel classifier, no signature validation, never says not AI, the four outcome names and `conclusive: false`

#### Scenario: Provenance wording
- **WHEN** the home page text about image files is scanned, apart from the limits strip and quoted tool output
- **THEN** it says a file claims something and never says an image is detected, verified, authentic, real or not AI

### Requirement: Home copy stays honest
Every statement on the home page SHALL pass `npm run check:copy`, SHALL contain no em dash, and SHALL describe only behaviour in the released SDK.

#### Scenario: Copy check passes
- **WHEN** `npm run check:copy` runs
- **THEN** it passes

#### Scenario: Browser tool stays on its own page
- **WHEN** the browser tool is used on its own page
- **THEN** it still reads text from an image locally with no request to another origin
