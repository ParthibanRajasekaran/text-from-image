# repo-contributor-experience Specification

## Purpose

Defines what the repository front door shows a visitor, how a first-time contributor is guided to a merged change, and the checks that stop the front door from drifting back to stale or generated-looking content.

## ADDED Requirements

### Requirement: Short README that leads with the product
The root `README.md` SHALL be at most 150 lines. Its first screen (the first 30 lines) SHALL state what RenderCheck does in one sentence, show a command or code sample, and show real tool output. It SHALL link to the install step, the quickstart, the package README, the security policy and the contributing guide. It SHALL NOT contain deployment procedures, bundle analysis, framework version badges, a request for stars, or text addressed to AI agents.

#### Scenario: README length
- **WHEN** the line count of the root README is measured
- **THEN** it is at most 150

#### Scenario: README first screen
- **WHEN** the first 30 lines of the root README are read
- **THEN** they contain an install command and a fenced code block of tool output

#### Scenario: README links resolve
- **WHEN** every relative link in the root README is resolved against the repository
- **THEN** each target file or folder exists

#### Scenario: README leaves out stale sections
- **WHEN** the root README is scanned for deployment steps, bundle analysis, a star request and agent instructions
- **THEN** none are present

### Requirement: No status reports in docs
The `docs/` folder SHALL NOT contain one-off implementation, verification or audit status reports. Every Markdown file in `docs/` SHALL be named in `docs/README.md`, and every file named there SHALL exist. No file in the repository SHALL link to a removed document.

#### Scenario: Status reports removed
- **WHEN** the file names in `docs/` are listed
- **THEN** none match the removed status report names recorded in this change

#### Scenario: Docs index complete
- **WHEN** `docs/README.md` is compared with the Markdown files in `docs/`
- **THEN** each file is named in the index and each indexed file exists

#### Scenario: No links to removed documents
- **WHEN** all tracked text files are scanned for the removed document names
- **THEN** none are found, except in the change record under `openspec/`

### Requirement: Roadmap that makes no promises it cannot keep
`ROADMAP.md` SHALL list work under Now, Next, Later and Not planned. Each item under Now, Next and Later SHALL link to an issue or an OpenSpec change. It SHALL NOT state delivery dates, customer demand, or adoption figures. The Not planned section SHALL include an ML classifier for AI images, screenshot provenance and any network service for provenance, as already fixed in the provenance specs.

#### Scenario: Roadmap sections
- **WHEN** `ROADMAP.md` is parsed
- **THEN** it has the sections Now, Next, Later and Not planned

#### Scenario: Roadmap items are linked
- **WHEN** each item under Now, Next and Later is read
- **THEN** it contains a link to an issue or to a path under `openspec/`

#### Scenario: Roadmap has no dates or demand claims
- **WHEN** `ROADMAP.md` is scanned for calendar dates, quarter names and the words customers, users demand and adoption
- **THEN** none are found

#### Scenario: Roadmap keeps the provenance boundaries
- **WHEN** the Not planned section is read
- **THEN** it names the ML classifier, screenshot provenance and network services for provenance

### Requirement: Governance states the real arrangement
`GOVERNANCE.md` SHALL state the current maintainers by name as they are, how a change is decided (an OpenSpec change reviewed in a pull request), how a contributor can become a reviewer and then a maintainer, how conflicts are settled, and what the project does not do. It SHALL NOT describe committees, boards or sponsors that do not exist.

#### Scenario: Governance sections
- **WHEN** `GOVERNANCE.md` is parsed
- **THEN** it has sections for maintainers, decisions, becoming a maintainer, conflicts and scope

#### Scenario: Governance names real people only
- **WHEN** the maintainers section is read
- **THEN** it lists only accounts that appear in `.github/CODEOWNERS`

### Requirement: First pull request path
`CONTRIBUTING.md` SHALL begin with a section "Your first pull request in 15 minutes" containing the commands to clone, install, run the tests for one area, make a change, and open a pull request, plus the label to search for starter issues. Every command in that section SHALL be one that the repository supports. `CONTRIBUTING.md` SHALL NOT link to a file that does not exist.

#### Scenario: First pull request section
- **WHEN** `CONTRIBUTING.md` is parsed
- **THEN** a section titled "Your first pull request in 15 minutes" appears before the code standards

#### Scenario: Contributing commands exist
- **WHEN** each `npm run` script named in the first pull request section is looked up
- **THEN** it is defined in the matching `package.json`

#### Scenario: Contributing links resolve
- **WHEN** every relative link in `CONTRIBUTING.md` is resolved
- **THEN** each target exists

### Requirement: Starter issues are real and checked
The change SHALL record a list of 8 to 10 starter issues. Each SHALL state the problem, the files involved, the acceptance check and a size, and SHALL have been reproduced or confirmed against the current main branch before it is filed. No starter issue SHALL need a secret, a paid service or private data. Issues SHALL be filed only after the maintainer approves the list.

#### Scenario: Starter issue count and fields
- **WHEN** the starter issue list in `design.md` is parsed
- **THEN** it has 8 to 10 entries and each has a problem, files, acceptance check and size

#### Scenario: Starter issues filed only after approval
- **WHEN** the tasks are read
- **THEN** filing the issues is a separate task that names the approval as its precondition

### Requirement: Repository settings are proposed, not applied
Changes to repository topics, Discussions, labels, private vulnerability reporting and licence detection SHALL be recorded as a checklist for the maintainer. This change SHALL NOT alter them.

#### Scenario: Settings checklist present
- **WHEN** `design.md` is read
- **THEN** it contains a checklist covering topics, Discussions, labels, private vulnerability reporting and licence detection

### Requirement: Front door copy rules
The files this change adds or edits (`README.md`, `CONTRIBUTING.md`, `ROADMAP.md`, `GOVERNANCE.md`, `docs/README.md`) SHALL contain no em dashes, no testimonial, customer name, logo claim or usage count that the repository cannot back, and no wording that presents the project as authored by or for an AI tool.

#### Scenario: No em dashes in front door files
- **WHEN** the five front door files are scanned
- **THEN** none contain an em dash

#### Scenario: No unbacked adoption claims
- **WHEN** the five front door files are scanned for testimonial, customer, trusted by and downloads figures
- **THEN** none are found

#### Scenario: Copy check passes
- **WHEN** the repository copy check is run
- **THEN** it exits with success
