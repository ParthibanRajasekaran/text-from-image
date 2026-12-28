# site-structure Specification

## Purpose

Defines the navigation, the footer and the set of pages of getrendercheck.com, and the rules that keep pages free of stale or unbacked content.

## Requirements

### Requirement: Lean header
The header SHALL contain Product, Provenance, Docs, Changelog, Resources, GitHub and the install control, in that order, and SHALL NOT contain an item named Access, SDK or Labs. Resources SHALL list Playwright, Cypress, Verification debt and Labs. The mobile menu SHALL list the same items.

#### Scenario: Header items
- **WHEN** the header is rendered at desktop width
- **THEN** its links are exactly Product, Provenance, Docs, Changelog, Resources, GitHub and the install control

#### Scenario: Resources menu
- **WHEN** the Resources menu is opened
- **THEN** it lists Playwright, Cypress, Verification debt and Labs

#### Scenario: Mobile menu matches
- **WHEN** the mobile menu is opened
- **THEN** it lists the same destinations as the desktop header

### Requirement: Complete footer
The footer SHALL have columns Product, Docs, Trust and Project. Trust SHALL include Security, Vulnerability disclosure, Privacy, Terms and Support. Project SHALL include About, Contact, GitHub, License, Contributing and Code of Conduct. The footer SHALL NOT link to a personal social profile.

#### Scenario: Footer columns
- **WHEN** the footer is rendered
- **THEN** it has the four columns with the listed links

#### Scenario: No personal profile link
- **WHEN** the footer links are listed
- **THEN** none points to a personal social profile

#### Scenario: Support makes no response promise
- **WHEN** the Support text is read
- **THEN** it names GitHub issues as the channel and promises no response time

### Requirement: Duplicate pages are merged
`/access` SHALL redirect to the install section of `/developers`. `/rendercheck` SHALL be an overview that links to `/developers` for install, quick start and reference, and SHALL NOT repeat them. The sitemap SHALL list only live, indexable routes.

#### Scenario: Access redirects
- **WHEN** `/access` is requested
- **THEN** the user reaches the install section of Docs with a visible notice and link

#### Scenario: Overview does not duplicate reference
- **WHEN** `/rendercheck` is rendered
- **THEN** it contains no install block and no API reference and links to `/developers`

#### Scenario: Sitemap lists live routes
- **WHEN** the sitemap is read
- **THEN** every entry resolves to a rendered route and no redirected or hidden route is listed

### Requirement: Hidden case studies
`/case-studies` SHALL be marked `noindex`, SHALL NOT appear in the sitemap or navigation, and SHALL NOT name a third party.

#### Scenario: Case studies hidden
- **WHEN** the route, the sitemap and the navigation are inspected
- **THEN** the page has `noindex` and is in neither the sitemap nor the navigation

#### Scenario: No third party named
- **WHEN** the page text is scanned
- **THEN** it names no company other than RenderCheck

### Requirement: Changelog is not stale
The `/changelog` page SHALL list the entries of the package changelog read at build time and say that the package changelog is the source of truth. It SHALL NOT show a roadmap list or name the retired package.

#### Scenario: Changelog matches the package
- **WHEN** the page is rendered
- **THEN** its newest entry equals the newest entry of the package changelog

#### Scenario: No roadmap or old name
- **WHEN** the page text is scanned
- **THEN** it contains no roadmap list and not the retired package name

### Requirement: Home metadata matches the hero
The title, description, social descriptions and structured data for the home page SHALL describe the same product as the home hero: offline checks for what a screen shows and for what an image file claims. They SHALL NOT lead with extracting text online or offer a browser tool.

#### Scenario: Title matches hero
- **WHEN** the home title and hero heading are read
- **THEN** both describe checking what a screen shows and what an image file claims, and neither leads with extracting text online

### Requirement: No unbacked claims while polishing
Every changed page SHALL pass the site copy check, and the site SHALL NOT state a certification, an SLA, an uptime figure, a customer count, an install count or a logo wall.

#### Scenario: Copy check passes
- **WHEN** `npm run check:copy` runs on the changed files
- **THEN** it passes

#### Scenario: No trust badges
- **WHEN** the pages are scanned for the words SOC, ISO, HIPAA, SLA, uptime and trusted by
- **THEN** none is found
