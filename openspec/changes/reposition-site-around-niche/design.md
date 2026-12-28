# Design

## Decisions

1. **One story, two proofs.** The niche is offline checks for AI-era output: what a screen shows and what an image file claims, local, with honest limits. The hero shows both as real artefacts side by side, not as claims. Nothing in it is a number or a logo.
2. **The provenance proof is not typed by hand.** The hero reads `src/content/provenance-samples.json`, the same file the Provenance page uses and that `packages/rendercheck/__tests__/provenance/site-samples.spec.ts` regenerates by running the real commands. If the CLI output changes, that test fails before the hero can drift.
3. **Headline.** Recommended: "Check what AI ships". The project rule is that provenance text never says an image is verified, authentic or real, so a headline built on "verify" sits badly next to the provenance proof. Supporting line: "RenderCheck reads what your UI shows and what an image file claims, on your machine, and says plainly what it cannot tell you." Alternative: keep "Verify what AI ships" for the assertion side only. Settled as recommended.
4. **No browser tool on the home page.** The tool stays on its own pages. Removing the section also removes the home page's upload control, the history drawer and the OCR hook it pulled in, which makes the home page lighter. The end-to-end test that drove the tool from the home page moves to the tool's page.
5. **Proof is things a visitor can open.** Each proof item links to where it can be checked: the npm package page (signed build attestation, shown there as a provenance badge), `LICENSE`, `packages/rendercheck/schemas`, `STABILITY.md`. "No network calls" links to the architecture page, which maps the claim to code and tests. The attestation claim is backed by a test that reads `.github/workflows/release-rendercheck.yml` for the provenance setting (`id-token: write`, trusted publishing), and I verified on 2026-12-28 that `@rendercheck/sdk@0.9.1` has a SLSA provenance attestation on the registry.
6. **Wording that cannot be confused.** "Provenance" means two things here: the image reader, and npm's build provenance. On the home page the second is called "signed build attestation" so the two never share a word.
7. **Limits strip uses the product's own words.** Metadata only. No pixel classifier. No signature validation. Never says an image is not AI. Four outcomes: `ai_claim_in_metadata`, `metadata_without_ai_claim`, `no_provenance_found`, `invalid`. `conclusive` is always false.
8. **Nav.** Product, Provenance, Docs, Changelog, Resources, GitHub, install control. Changelog leaves Resources because a changelog that moves is evidence of a live project. Labs and Verification debt stay in Resources so they remain reachable.
9. **Sequence.** Tests first for each scenario, then the change, one group per commit. Page structure keeps one `main` and one `h1`, so the existing quality tests keep guarding layout shift, overflow and target sizes.

## Layout

```
Hero (1440)                                    Hero (375)
+------------------------------------+         +----------------------+
| Check what AI ships                |         | Check what AI ships  |
| supporting line                    |         | supporting line      |
| [Read the docs] [Try the CLI]      |         | [Read the docs]      |
| npx @rendercheck/sdk provenance .. |         | [Try the CLI]        |
+-----------------+------------------+         | Proof 1: assertion   |
| Proof 1         | Proof 2          |         | Proof 2: report      |
| FAIL expected   | outcome:         |         +----------------------+
| vs read         | ai_claim_in_...  |
|                 | conclusive:false |
+-----------------+------------------+
```

Below the hero, in order: Built for pipelines, Proof you can check, What it will not claim, the legibility slider (kept, it explains the pixel check), the CI snippet, the author section and the status section.

## Copy (draft, subject to the scenarios)

- Pipelines: "Exit 0 means a report was produced. Exit 1 only when you ask for it with `--fail-on`. Exit 2 means an invalid file or a tool error." / "An MCP server for agents." / "JSON Schemas for every report." / "A written stability policy."
- Proof: "Signed build attestation on every npm release", "MIT licence", "Published JSON Schemas", "No network calls from the SDK".
- Limits: "Reads metadata a file already carries. No pixel classifier. No signature validation. Never says an image is not AI. Four outcomes. Always conclusive: false."

## What is kept, changed, removed

| Piece | Decision |
| --- | --- |
| `HeroStage` | Rewritten for the two proofs. |
| `FactsStrip`, `TrustBadges`, `ProofLedger` | Rewritten around the checkable proof; browser-only facts removed. |
| `LegibilitySlider` | Kept unchanged. |
| `BentoGrid`, `WorkflowSteps` | Read for browser-tool wording during apply; reworded or trimmed, not redesigned. |
| Browser OCR section and its hooks | Removed from the home page only. |
| Tool pages, legal pages, converter pages, sitemap | Unchanged. |

## Decisions on the open questions

Settled with the maintainer on 2026-12-28, each as recommended.

1. Headline: "Check what AI ships". "Verify" stays for the product name and for the UI text assertion, not for the headline.
2. The hero's provenance panel shows the plain-text report, with a link to the JSON Schema for the JSON form.
3. The author section stays on the home page, kept short.

## Risks

- A visitor who came for the free converter sees no tool on the home page. Mitigation: the converter pages and their sitemap entries are untouched here; removing them is a separate decision.
- The two-proof hero is tall on a phone. Mitigation: the layout test at 375 px (no overflow, targets at least 24 px) and the layout-shift measurement from `scripts/measure-site.mjs`.
- Copy drift. Mitigation: the home text scan scenarios and `npm run check:copy` run in CI.
