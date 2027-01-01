## Decisions

**Declared scope must cover implied scope, not equal it.** Files imply scopes by path. The description must tick every implied scope and may tick more. A pull request that touches SDK source and ticks only "docs" fails, and a pull request that ticks extra scopes does not.

**Test files imply nothing.** A test added alongside a change does not demand its own scope.

**Bots are exempt.** Dependabot writes its own description. The check skips pull requests authored by `dependabot[bot]`.

**Text in, verdict out.** The rules are a pure function of the description text, the author and the changed files, so they have unit tests. The script only reads the environment and prints.

**Bootstrap.** The workflow runs the script only when the base commit has it, so the pull request that adds it is not failed by its own absence.

**Summary, not labels.** The scope goes to the job summary. Labels would need `pull_request_target`.
