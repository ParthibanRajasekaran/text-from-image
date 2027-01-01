## ADDED Requirements

### Requirement: Root Action reports records without running tests
The root action SHALL resolve the local report reader relative to its own installed path. Upload SHALL default to false. The count SHALL represent recorded failures, not a test result.

#### Scenario: Root action shares the report reader
- **WHEN** the root action is installed from a repository ref
- **THEN** its metadata invokes the existing report reader using the installed action path and exposes the recorded failure count

#### Scenario: Artifact upload is opt-in
- **WHEN** no upload input is configured
- **THEN** the action does not upload a report directory

#### Scenario: Empty reports do not imply passing tests
- **WHEN** the reader sees no valid failure records
- **THEN** its summary says there were no records and does not infer that tests ran or passed
