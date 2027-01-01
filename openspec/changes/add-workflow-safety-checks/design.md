## Decisions

**Text checks, no YAML parser.** The test reads the files as text. A full parser is not a direct dependency of the root package, and the checks need only lines: a `uses:` line, a `permissions:` key at column zero, a `${{ ... }}` expression. Simple checks are also easier to audit.

**Pin by SHA with the tag in a comment.** A SHA cannot be moved by the action's owner. The comment keeps the human-readable version, and Dependabot rewrites both.

**Untrusted fields only through `env`.** Expressions such as the pull request title, body, head branch name or commit message are attacker-controlled text. Used directly in a `run:` they become shell syntax. The test allows them in `if:` conditions and in `env:` assignments only.

**Allowlists name the exceptions.** The deploy workflow uses secrets on a pull request trigger, gated by a label, and the release workflow needs `id-token: write` for npm provenance. Each is named in the test with its reason.
