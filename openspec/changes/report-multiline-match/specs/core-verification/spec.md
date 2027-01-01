## ADDED Requirements

### Requirement: Multiline match diagnostics report contributing lines
A successful match that spans OCR lines SHALL report the text of the contributing lines and compute confidence on the contributing words. Its region SHALL cover the contributing lines, not an unrelated closest line. The underlying whole-number and exact-text match rules SHALL remain unchanged.

#### Scenario: Multiline result shows contributing text
- **WHEN** the expected text spans two recognized lines and another label is elsewhere in the image
- **THEN** the returned text, region and confidence reflect the contributing lines rather than the unrelated label

#### Scenario: Multiline number remains whole
- **WHEN** an expected multiline label ends in 1 but the recognized label ends in 10
- **THEN** it does not match
