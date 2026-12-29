## ADDED Requirements

### Requirement: Failure analysis is bounded
Explaining a mismatch SHALL take bounded time and memory however long the texts are. A text pair too long for an exact character diff SHALL get an approximate diff that says it is approximate, and the verdict SHALL NOT depend on the diff.

#### Scenario: Long mismatch stays bounded
- **WHEN** two different texts of 16,000 characters each are compared
- **THEN** the comparison finishes in under five seconds and the verdict is a mismatch

### Requirement: One error prefix
A command line error SHALL start with `rendercheck: ` once and SHALL NOT repeat the product name inside the message.

#### Scenario: Single prefix
- **WHEN** the command line fails because the image is empty or an option is invalid
- **THEN** the message on standard error starts with `rendercheck: ` and does not contain `RenderCheck:`
