# site-quality Specification

## Purpose

Defines measured accessibility and performance requirements for getrendercheck.com, checked in tests and in the browser.

## Requirements

### Requirement: One main landmark
Every page SHALL have exactly one `main` landmark.

#### Scenario: Single main on every route
- **WHEN** each route is rendered
- **THEN** it has exactly one main landmark

### Requirement: Targets and focus
Interactive controls in the header, footer and code blocks SHALL be at least 44 px high on touch viewports, and at least 24 px on all viewports. Focus SHALL be visible and never hidden under the sticky header.

#### Scenario: Header copy control size
- **WHEN** the header install copy control is measured at 375 px
- **THEN** it is at least 44 px high

#### Scenario: Footer link spacing
- **WHEN** the footer links are measured
- **THEN** each has a target of at least 24 px

#### Scenario: Focus not obscured
- **WHEN** the tab key moves focus to a link under a sticky header
- **THEN** the focused element is fully visible

### Requirement: Copy announcements
A copy control SHALL keep a stable accessible name, and its result SHALL be announced through one polite live region outside the button.

#### Scenario: Stable name
- **WHEN** a copy control is activated
- **THEN** its accessible name does not change

#### Scenario: Live region outside the button
- **WHEN** a copy control is activated
- **THEN** a polite live region outside the button contains the result text

### Requirement: Layout stability
On the home, Provenance and Developers routes the cumulative layout shift SHALL be below 0.1 at 375 px and at 1440 px.

#### Scenario: Shift below threshold
- **WHEN** each route is loaded and layout shift is observed for three seconds
- **THEN** the total is below 0.1

### Requirement: No horizontal page overflow
Pages SHALL NOT scroll horizontally at 375 px. Wide code SHALL scroll inside its own block.

#### Scenario: No page overflow
- **WHEN** each route is loaded at 375 px
- **THEN** the document width equals the viewport width

### Requirement: Structured data and fonts
Provenance and Developers JSON-LD SHALL include a headline and an author. Fonts that are declared SHALL be used, and the code font SHALL be preloaded on routes with code blocks.

#### Scenario: JSON-LD fields
- **WHEN** the JSON-LD of the two pages is parsed
- **THEN** each has a headline and an author

#### Scenario: No unused fonts
- **WHEN** the font declarations are compared with the fonts the pages use
- **THEN** every declared font is used

### Requirement: Contrast of small glyphs
Text and glyphs that carry meaning SHALL meet contrast. Decorative glyphs SHALL be hidden from assistive technology.

#### Scenario: Destructive glyph
- **WHEN** the small destructive glyph on the home page is checked
- **THEN** it meets 4.5 to 1 or is hidden from assistive technology

### Requirement: Text colours follow the theme
Text on a themed surface SHALL use theme colours and not a fixed white, so it is readable in both light and dark. This applies to the Verification Debt Score answers and headings and to the step numbers on the converter tool pages.

#### Scenario: Debt score answers are readable
- **WHEN** the Verification Debt Score page source is read
- **THEN** its answer buttons and headings use no fixed white text or white hover fill

#### Scenario: Step numbers are readable
- **WHEN** the step number tiles of the converter tool pages are read
- **THEN** their text colour is the theme colour that pairs with the tile fill, not fixed white
