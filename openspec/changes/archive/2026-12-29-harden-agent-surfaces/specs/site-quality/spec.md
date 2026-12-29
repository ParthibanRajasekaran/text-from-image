## ADDED Requirements

### Requirement: Text colours follow the theme
Text on a themed surface SHALL use theme colours and not a fixed white, so it is readable in both light and dark. This applies to the Verification Debt Score answers and headings and to the step numbers on the converter tool pages.

#### Scenario: Debt score answers are readable
- **WHEN** the Verification Debt Score page source is read
- **THEN** its answer buttons and headings use no fixed white text or white hover fill

#### Scenario: Step numbers are readable
- **WHEN** the step number tiles of the converter tool pages are read
- **THEN** their text colour is the theme colour that pairs with the tile fill, not fixed white
