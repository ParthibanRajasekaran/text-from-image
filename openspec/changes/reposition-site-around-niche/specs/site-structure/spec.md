## MODIFIED Requirements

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

### Requirement: Home metadata matches the hero
The title, description, social descriptions and structured data for the home page SHALL describe the same product as the home hero: offline checks for what a screen shows and for what an image file claims. They SHALL NOT lead with extracting text online or offer a browser tool.

#### Scenario: Title matches hero
- **WHEN** the home title and hero heading are read
- **THEN** both describe checking what a screen shows and what an image file claims, and neither leads with extracting text online
