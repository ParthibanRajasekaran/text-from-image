## ADDED Requirements

### Requirement: Numbers are matched whole
When the expected text begins with a digit, the character before the match in the read text SHALL NOT be a digit. When it ends with a digit, the character after the match SHALL NOT be a digit. This SHALL hold for the pixel match, the DOM text check and the choice of the best line, and therefore for `toShowCurrency` and `toShowDate`. A match SHALL otherwise still be a substring match.

#### Scenario: Longer number is not a match
- **WHEN** the expected text is `$14.00`, `1.234,50 €` or `Total: $14` and the screen shows `$14.001`, `11.234,50 €` or `Total: $140.00`
- **THEN** the text is not found

#### Scenario: Substring still matches
- **WHEN** the expected text is `$14` and the screen shows `Total: $14.00 USD`
- **THEN** the text is found

#### Scenario: Currency helper uses the boundary
- **WHEN** the expected text produced for 14 US dollars is checked against `$14.001`
- **THEN** it is not found, and it is found against `$14.00`

### Requirement: Confidence comes from the matched words
The confidence of a match SHALL be the mean confidence of the words that make up the matched text. When those words cannot be located in the line, the mean of the line SHALL be used.

#### Scenario: Icons on the line do not lower confidence
- **WHEN** the line holds two low-confidence icon words and the words of `Total: $14.00` read with high confidence
- **THEN** the reported confidence is that of the matched words and the assertion passes the default confidence threshold

### Requirement: A contrast failure says how it was measured
A failure caused by the contrast threshold SHALL say that the ratio is measured from the rendered pixels and that small or thin text can read lower than its CSS colours.

#### Scenario: Contrast failure explains the measurement
- **WHEN** an assertion fails because the contrast is below `minContrastRatio`
- **THEN** its message includes the sentence that the ratio is measured from the rendered pixels
