# provenance-site-page Specification

## Purpose

Defines the `/provenance` page of getrendercheck.com: a page for developers who want to embed the provenance reader and the diff. It states what the tool answers, shows its sample output, and says plainly what it never claims.

## ADDED Requirements

### Requirement: Page exists and is reachable
The site SHALL serve a page at `/provenance` with exactly one level-one heading, a title, a description and a canonical URL of `https://getrendercheck.com/provenance`, and a `TechArticle` JSON-LD block. The page SHALL be linked from the header, the footer, the home page, the Developers page, `public/sitemap.xml` and `public/llms.txt`.

#### Scenario: Page renders
- **WHEN** the route `/provenance` is rendered
- **THEN** the page has exactly one level-one heading and a `TechArticle` JSON-LD block

#### Scenario: Page metadata
- **WHEN** the page sets its metadata
- **THEN** the canonical URL is `https://getrendercheck.com/provenance` and the description mentions metadata

#### Scenario: Links to the page
- **WHEN** the header, footer, home page, Developers page, sitemap and `llms.txt` are read
- **THEN** each contains a link to `/provenance`

### Requirement: Sections in order
The page SHALL contain these sections in this order, each with its own heading: what the tool answers, quickstart, sample output, built to be embedded, why you can trust the verdict, limits.

#### Scenario: Section order
- **WHEN** the headings of the page are listed
- **THEN** they appear in the stated order

### Requirement: Quickstart is runnable
The quickstart SHALL show the command line (`npx @rendercheck/sdk provenance <image>` and `provenance diff <original> <processed>`), the MCP configuration with the tools `check_provenance` and `compare_provenance` named, and the library import `@rendercheck/sdk/provenance`. Every command and import shown SHALL exist in the current published package.

#### Scenario: Quickstart content
- **WHEN** the quickstart is read
- **THEN** it shows the read command, the diff command, the MCP configuration and the library import

#### Scenario: Commands exist
- **WHEN** each command shown in the quickstart is parsed by the package's command line
- **THEN** none is rejected as an unknown command or option

### Requirement: Sample output only
The sample output on the page SHALL come from a data file, and a package test SHALL run the real command on generated fixture images and fail when the output differs from the data file. The page SHALL NOT show output that no command produced.

#### Scenario: Samples match the tool
- **WHEN** the read and the diff commands are run on the fixture images
- **THEN** their text output equals the sample text in the data file, and their JSON output equals the sample JSON

#### Scenario: Page shows the samples
- **WHEN** the page is rendered
- **THEN** it contains the sample text from the data file for a read and for a diff

### Requirement: Built to be embedded
The page SHALL state, for integrators: the exit codes of `provenance` and `provenance diff` (0 for any report, 2 for an unusable input or a tool error, 1 only with an opt-in gate), the top-level fields of the JSON reports including `report_version`, the four outcomes, the four diff headlines, the four MCP tools, and the library export.

#### Scenario: Exit codes stated
- **WHEN** the embedding section is read
- **THEN** it states that 0 means a report was produced and not that an image passed, that 2 means an unusable input or a tool error, and that 1 happens only with `--fail-on`

#### Scenario: Fields and tools named
- **WHEN** the embedding section is read
- **THEN** it names `report_version`, `outcome`, `conclusive`, `headline`, the four MCP tools and `@rendercheck/sdk/provenance`

### Requirement: Honest limits are stated on the page
The page SHALL state that it reads metadata only, does not validate signatures, does not analyse pixels, runs offline, never says an image is not AI, and that `conclusive` is always false. It SHALL state the numeric limits of the reader (64 MiB per file, 1 MiB per text value, XMP packet and manifest, 10,000 chunks) and of folder mode (10,000 image files and 32 directory levels per side).

#### Scenario: Limits stated
- **WHEN** the trust and limits sections are read
- **THEN** they state metadata only, no signature validation, no pixel analysis, offline, `conclusive` always false and the numeric limits

#### Scenario: Never says not AI
- **WHEN** the page is read
- **THEN** it states that absence of metadata is not evidence about how an image was made

### Requirement: No unbacked claims
The page copy SHALL NOT contain testimonials, customer names or logos, ranking or superiority words ("only", "first", "leading", "best", "unique" used as claims about the product), a confidence figure for provenance, dates of regulation, accuracy percentages, or the words "real", "authentic", "genuine", "verified", "trusted", "clean", "safe", "detected" or "flagged" as statements about an image. It SHALL contain no em dash.

#### Scenario: Claim words absent
- **WHEN** the page text is scanned for the listed words and a confidence figure
- **THEN** none is found outside quoted tool output that states what the tool never says

#### Scenario: Site copy check passes
- **WHEN** `npm run check:copy` runs
- **THEN** it passes with the page present

### Requirement: Accessible and fast page
The page SHALL pass the same accessibility checks as the Developers page: one `main` landmark, labelled navigation, keyboard-scrollable code blocks with an accessible name, and a copy button of at least 44 pixels for each copyable block. The page SHALL load its code lazily as the other pages do.

#### Scenario: Landmarks and code blocks
- **WHEN** the page is rendered
- **THEN** it has one `main` landmark and every scrollable code block has an accessible name

#### Scenario: Lazy route
- **WHEN** the router is inspected
- **THEN** the `/provenance` route loads the page with a lazy import
