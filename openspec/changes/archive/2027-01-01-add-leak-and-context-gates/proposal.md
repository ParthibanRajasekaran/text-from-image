## Why

Two risks remain after the diff rules and the API baseline.

Data leakage: an agent or contributor can commit a token, a private key, a `.env` file, an absolute path from their own machine or a personal email, in code, docs, fixtures or logs. Commit hooks run on one machine only, and a repository that ships an SDK and takes outside pull requests needs the check in CI and in the same place as the other diff rules.

Context rot: the rules file is what every agent reads first. If it grows without limit, or names a file or a script that no longer exists, agents follow stale instructions with full confidence. Other long documents in `docs/` describe an older system and do the same.

## What Changes

- Diff rules `no-secrets`, `no-secret-files`, `no-local-paths` and `no-personal-email` fail a pull request that adds a token, private key, secret-looking assignment, a file such as `.env` or `*.pem`, a home directory path, or a non-noreply email address. A maintainer approves an exception with `allow:<rule>`.
- A test keeps `AGENTS.md` under 150 lines and checks that every path and every `npm run` script it names exists.
- Short scoped rules files for `packages/rendercheck/src/provenance/` and `packages/rendercheck/src/core/`, with a `CLAUDE.md` pointer beside each, so the rules for a sensitive area load when an agent works there and stay out of the root file.
- `AGENTS.md` gains a short coding standards section (strict types, pure logic with IO at the edges, explicit errors, one test per behaviour, no secrets or personal data in the repository).

## Capabilities

### Modified Capabilities

- `change-safety-gates`: leakage rules, and the limits on the rules files.

## Impact

- Code: `scripts/guards/diff-rules.mjs`, `src/test/diffGuards.spec.ts`, a new `src/test/agentsFile.spec.ts`, `AGENTS.md`, two scoped rules files.
- Known limits: patterns catch common shapes, not every secret. They are a net under the local secret scan and GitHub secret scanning, not a replacement. Emails in existing files are untouched; only added lines are read.
