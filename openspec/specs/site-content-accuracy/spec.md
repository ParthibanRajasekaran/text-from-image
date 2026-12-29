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
