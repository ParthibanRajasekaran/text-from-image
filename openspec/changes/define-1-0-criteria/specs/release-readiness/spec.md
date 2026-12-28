## ADDED Requirements

### Requirement: A written 1.0 definition
The repository SHALL contain `docs/1.0-readiness.md`, which lists the criteria for removing the developer beta label as a checklist. Each item SHALL be marked met or not met, and an item marked met SHALL link to the file, test or page that is the evidence.

#### Scenario: Readiness document exists
- **WHEN** the repository is read
- **THEN** `docs/1.0-readiness.md` exists, is linked from the docs index, and each checklist item is marked met or not met

#### Scenario: Met items have evidence
- **WHEN** an item in the checklist is marked met
- **THEN** it links to a file in the repository that exists

### Requirement: Criteria cover the whole product
The checklist SHALL include at least: stability promises with enforcing tests for the matchers and for the `verify` and `read` commands, a compatibility matrix in which every row is run in CI, a statement of OCR accuracy limits and supported languages, a documented upgrade and deprecation path, and at least one piece of real, named adoption evidence recorded with the user's permission.

#### Scenario: Required criteria present
- **WHEN** the checklist is read
- **THEN** it contains items for stability of the matchers and the verify and read commands, the compatibility matrix, OCR limits and languages, the upgrade path and adoption evidence

#### Scenario: No invented evidence
- **WHEN** the adoption evidence item is marked met
- **THEN** it links to a record under `docs/evidence` that names the source and states that permission was given

### Requirement: One status line everywhere
The README, the package README, the home page status section and the header badge SHALL describe the status with the same facts: the version line is 0.x, the provenance commands and tools are covered by the stability policy, and the matchers and the verify and read commands can still change. None of them SHALL call the product stable, production-ready or generally available while an item in the checklist is not met.

#### Scenario: Status wording is consistent
- **WHEN** the status text in the four places is compared
- **THEN** each states the 0.x line and the stability scope, and none claims the product is stable or production-ready

#### Scenario: Label follows the checklist
- **WHEN** any checklist item is marked not met
- **THEN** the developer beta label is still shown on the README, the home page and the header
