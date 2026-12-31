## ADDED Requirements

### Requirement: Numbers are matched whole
A match SHALL be a substring match that is not a piece of a longer number. A digit, a decimal or thousands separator followed by a digit, or the minus sign of a negative number next to the match SHALL make it a different number, except that a minus sign after a letter or a digit (a date, a hyphenated word) is not a sign. Digits are all Unicode decimal digits. The rule SHALL apply to every assertion path, to the choice of the best line and to the currency and date explanations.

#### Scenario: Longer number is not a match
- **WHEN** the expected text is `$14.00`, `1.234,50 €`, `Total: $14`, `234.50`, `1,234`, `14.00` or `5` and the screen shows `$14.001`, `11.234,50 €`, `Total: $14.99`, `1,234.50`, `1,234,567`, `-14.00` or `(-5)`
- **THEN** the text is not found, and the same holds for digits outside the ASCII range

#### Scenario: Substring still matches
- **WHEN** the expected text is `Total: $14.00` and the screen shows `Total: $14.00 USD`, or the expected text is `$14` and the screen shows `The price is $14.`, or the expected text is `03-04` and the screen shows `2026-03-04`
- **THEN** the text is found, and a later whole occurrence is found even when an earlier one is part of a longer number

#### Scenario: Currency helper uses the boundary
- **WHEN** the expected text produced for 14 US dollars is checked against `$14.001`
- **THEN** it is not found, and it is found against `$14.00`

### Requirement: The DOM comparison is a substring test
The comparison of the expected text with the DOM text SHALL stay a plain substring test, because inline elements can make `innerText` differ from what is on the screen.

#### Scenario: DOM check stays a substring test
- **WHEN** the DOM text contains the expected text as a piece of a longer string and the pixels show the expected text
- **THEN** the assertion passes, and it fails with DOM_MISMATCH when the DOM text does not contain the expected text at all

### Requirement: Confidence and contrast come from the matched words
The confidence of a match SHALL be the mean confidence of the words that make up the matched text, and the contrast SHALL be measured on those words. When those words cannot be located in the line, the whole line SHALL be used.

#### Scenario: Icons on the line do not lower confidence
- **WHEN** the line holds two low-confidence icon words and the words of `Total: $14.00` read with high confidence
- **THEN** the reported confidence is the mean of the matched words, whatever the order the words are listed in, and the line holding the whole number is the line used

#### Scenario: Contrast uses the matched words
- **WHEN** the same line is evaluated
- **THEN** the words handed to the contrast measurement are exactly the matched words

### Requirement: A contrast failure says how it was measured
A failure caused by the contrast threshold SHALL say that the ratio is measured from the rendered pixels and that small or thin text can read lower than its CSS colours.

#### Scenario: Contrast failure explains the measurement
- **WHEN** an assertion fails because the contrast is below `minContrastRatio`
- **THEN** its message includes the sentence that the ratio is measured from the rendered pixels
