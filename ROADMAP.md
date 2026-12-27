# Roadmap

This is a direction, not a promise. It lists work that already has an issue or an OpenSpec change, so every item can
be inspected, discussed and picked up. There are no delivery dates. Items move between sections as work starts or
stops, and the reasoning stays in the linked issue or change.

## Now

Work that is open today.

- Contributor onboarding: README, docs index, roadmap, governance and a first pull request path. See [polish-repo-for-contributors](./openspec/changes/polish-repo-for-contributors).
- Site redesign: final review of the merged redesign, then archive the change. See [redesign-site-enterprise](./openspec/changes/redesign-site-enterprise).
- Turn on and document GitHub private vulnerability reporting. See [#116](https://github.com/ParthibanRajasekaran/rendercheck/issues/116).

## Next

Scoped and ready for someone to take.

- One reproducible screenshot text overflow edge case for the OCR assertions. See [#189](https://github.com/ParthibanRajasekaran/rendercheck/issues/189).
- Bundle more OCR languages beyond English, one language at a time. See [#113](https://github.com/ParthibanRajasekaran/rendercheck/issues/113).
- Starter issues for a first contribution: [#204](https://github.com/ParthibanRajasekaran/rendercheck/issues/204), [#206](https://github.com/ParthibanRajasekaran/rendercheck/issues/206), [#207](https://github.com/ParthibanRajasekaran/rendercheck/issues/207), [#208](https://github.com/ParthibanRajasekaran/rendercheck/issues/208), [#209](https://github.com/ParthibanRajasekaran/rendercheck/issues/209), [#210](https://github.com/ParthibanRajasekaran/rendercheck/issues/210), [#211](https://github.com/ParthibanRajasekaran/rendercheck/issues/211) and [#212](https://github.com/ParthibanRajasekaran/rendercheck/issues/212).
- Triage dependency advisories in build and development tooling. See [#117](https://github.com/ParthibanRajasekaran/rendercheck/issues/117).

## Later

Ideas that are written down and will only move if someone needs them. Open an issue and describe your use case to bring one forward.

- Single sign-on, only if a team asks for it. See [#115](https://github.com/ParthibanRajasekaran/rendercheck/issues/115).
- A hosted history of failures across CI runs. See [#114](https://github.com/ParthibanRajasekaran/rendercheck/issues/114).

## Not planned

These are deliberate boundaries, recorded in the provenance specs under [openspec/specs](./openspec/specs).

- An ML classifier that guesses whether pixels look AI generated. The provenance reader reads metadata a file already carries and nothing else.
- Provenance claims about screenshots. Screenshots lose provenance metadata, so the tool makes no statement about them.
- Any network service for provenance: no uploads, no remote manifest or trust list fetching, no telemetry.
- Saying an image is "not AI", "real" or "authentic". Missing metadata is not evidence, and every report states `conclusive: false`.
- Signature validation of C2PA manifests. Manifests are read and reported as unsigned claims.
