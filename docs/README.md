# Documentation

Reference material for the RenderCheck repository. The SDK has its own docs in [`packages/rendercheck`](../packages/rendercheck/README.md), and the public documentation is at [getrendercheck.com/developers](https://getrendercheck.com/developers).

## Product

- [prd/PRD.md](./prd/PRD.md): product requirements, the feature inventory, the consistency findings and the gap register for engineers. Detailed assessments are in [prd/reports](./prd/reports).

## Architecture

- [ARCHITECTURE.md](./ARCHITECTURE.md): how the site, the browser OCR tool and the SDK fit together, and which test backs each privacy claim.
- [adr/](./adr): architecture decision records. Start with [0001-adopt-sdd.md](./adr/0001-adopt-sdd.md); the provenance scope is in [0002-metadata-only-provenance.md](./adr/0002-metadata-only-provenance.md).

## Operations

- [DEPLOYMENT.md](./DEPLOYMENT.md): how the site is built and deployed.
- [NO_DRIFT.md](./NO_DRIFT.md): keeping production and local builds aligned.
- [GUARDRAILS.md](./GUARDRAILS.md): the environment variable checks that run before a build.
- [ERROR_HANDLING_GUIDE.md](./ERROR_HANDLING_GUIDE.md): error types in the browser tool and how they are shown.

## Migration

- [MIGRATION.md](./MIGRATION.md): moving from the older page structure to the current one.
- [DEPRECATED.md](./DEPRECATED.md): the deprecation policy and the list of deprecated modules.

## Releases

- [release-notes/](./release-notes): notes for each SDK release. The changelog of record is [`packages/rendercheck/CHANGELOG.md`](../packages/rendercheck/CHANGELOG.md).

## Evidence

- [evidence/](./evidence): how public signals about the project are recorded, with the script that takes dated snapshots (`scripts/evidence-snapshot.mjs`).
- [build/](./build): an audit of site claims used by `scripts/claims-audit.mjs`.
