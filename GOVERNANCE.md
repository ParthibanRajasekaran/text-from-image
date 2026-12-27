# Governance

RenderCheck is a small open source project with one maintainer. This page says how it is run today so that you know
what to expect, and how that can change.

## Maintainers

- [@ParthibanRajasekaran](https://github.com/ParthibanRajasekaran): owns the repository, reviews and merges every pull request, and publishes releases to npm.

Review is requested automatically from the owners listed in [`.github/CODEOWNERS`](./.github/CODEOWNERS). Because there
is one maintainer, reply times are best effort and are not guaranteed. A pull request that has had no reply for two weeks
can be nudged with a comment.

## Decisions

- **Small changes** (a fix, a test, a docs improvement) are decided in the pull request. Anyone can open one.
- **Behaviour changes** (a new flag, a new field in a report, different wording of a verdict, a new tool) are proposed as an [OpenSpec](https://github.com/Fission-AI/OpenSpec) change in `openspec/changes/`. The proposal, the scenarios and the tasks are reviewed in a pull request before the code is written, and the change is archived into `openspec/specs/` when it ships.
- **Released behaviour** is covered by [STABILITY.md](./packages/rendercheck/STABILITY.md). A removal is announced under a Breaking heading in the changelog first.
- **Releases** are cut by the maintainer from a tagged commit. The package is published from CI with npm trusted publishing, not from a laptop.

The maintainer makes the final call when reviewers disagree, and writes the reason in the pull request.

## Becoming a maintainer

There is no waiting list and no quota. The path is:

1. Contribute: merged pull requests, issue triage or reviews of other people's work.
2. Review: after a few merged contributions you can be asked to review pull requests in an area you know. Reviewing does not grant merge rights.
3. Maintain: a contributor who has reviewed well over a period of months can be invited to become a maintainer, with write access and an entry in `CODEOWNERS`. The invitation comes from the existing maintainer and is recorded in this file.

A maintainer who steps away is moved to an emeritus list in this file. Nothing is lost by stepping away and returning.

## Conflicts

Disagreements are settled in the open, in the issue or pull request where they started. Conduct problems are handled
under the [Code of Conduct](./CODE_OF_CONDUCT.md). Security reports go through [SECURITY.md](./SECURITY.md) and not
through public issues.

## Scope

What the project will and will not do is written down in [ROADMAP.md](./ROADMAP.md) under Not planned, and in the
specs under `openspec/specs/`. In short: RenderCheck reads text from rendered pages and reads provenance metadata that a
file already carries, locally and offline. It does not upload images, run a hosted service for provenance, or give a
verdict that an image is or is not AI generated.

The project is not backed by a company or foundation, and it has no paid support or service level.
