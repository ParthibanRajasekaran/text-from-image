## ADDED Requirements

### Requirement: Claude Code sessions are guarded by committed hooks
The repository SHALL commit Claude Code hooks that refuse an edit to a protected path unless `RENDERCHECK_MAINTAINER=1` is set, and that, when the agent stops, run the diff rules over the working tree and block the stop once with the findings. The hooks SHALL use the same protected-path list and the same rules as the CI check, and SHALL do nothing when git or the base ref is unavailable.

#### Scenario: Protected edit refused
- **WHEN** an agent edits `.github/workflows/quality.yml` and the maintainer switch is not set
- **THEN** the hook exits with the block code and names the file

#### Scenario: Maintainer edit allowed
- **WHEN** the same edit is made with `RENDERCHECK_MAINTAINER=1`
- **THEN** the hook allows it

#### Scenario: Ordinary edit allowed
- **WHEN** an agent edits `packages/rendercheck/src/core/text.ts`
- **THEN** the hook allows it

#### Scenario: Findings block the stop once
- **WHEN** the working tree contains a skipped test and the agent stops for the first time
- **THEN** the stop hook blocks with the finding, and a second stop in the same turn is not blocked

#### Scenario: No base, no block
- **WHEN** the base ref cannot be found
- **THEN** the stop hook allows the stop
