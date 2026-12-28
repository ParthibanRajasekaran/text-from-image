# BA2: Provenance and AI-image-detection ecosystem for RenderCheck

Research date: 2026-12-28. Method: WebSearch plus WebFetch. Items marked [UNVERIFIED] came from secondary or conflicting sources. No search or request contained personal names. Several primary pages (c2patool docs, SynthID blog detail, PetaPixel) returned 403 or empty, so some facts rest on search snippets; those are marked.

## 1. Tool and standard landscape

| Item | What it does | Licence / price (as published) | Online/offline | Strengths | Weaknesses vs RenderCheck niche |
|---|---|---|---|---|---|
| c2pa-rs (Rust SDK) | Parses AND validates C2PA manifests, creates/signs, embeds. Beta 0.x with batched breaking changes. https://raw.githubusercontent.com/contentauth/c2pa-rs/main/README.md | MIT OR Apache-2.0 (same README) | Library, offline-capable | Reference implementation; broad format support | API instability; builds around signing/validation, not an honest four-state verdict; trust-list handling is the user's problem |
| c2patool (CLI) | C2PA command-line tool, now in its own repo (README above). Crate metadata dual MIT OR Apache-2.0 (https://docs.rs/crate/c2patool/0.26.68/source/Cargo.toml); an older GitHub listing showed Apache-2.0 only (https://github.com/orgs/contentauth/repositories), licence text itself not opened [UNVERIFIED] | Free | Offline | The de facto CLI; the incumbent RenderCheck must interoperate with | C2PA only: no XMP/IPTC DigitalSourceType, no PNG generator chunks (ComfyUI/A1111) as far as sources show [UNVERIFIED, not checked against its current docs]; no diff mode or CI gate known |
| c2pa-python | Reads and validates C2PA manifests; PyPI `c2pa-python`, Python 3.10+, dual Apache-2.0/MIT. https://github.com/contentauth/c2pa-python , https://pypi.org/project/c2pa-python/ | Free | Offline | Easy embedding in pipelines | Same C2PA-only scope |
| c2pa-js / @contentauth/c2pa-web, @contentauth/c2pa-node | JS SDKs; node-v2 folded into c2pa-js (docs say June 2026); Node 22+; native add-on. https://opensource.contentauthenticity.org/docs/sdk-repos/c2pa-js/ | Free, OSS (licence not confirmed here) [UNVERIFIED] | Offline | JS ecosystem coverage | Churn in package names signals instability |
| Content Credentials Verify / Adobe Inspect | Drag-drop inspection; if metadata stripped, can try watermark then fingerprint match, then verify manifest. https://helpx.adobe.com/creative-cloud/help/cai/adobe-content-authenticitiy-inspect.html , durable credentials: https://contentauthenticity.org/blog/durable-content-credentials | Free web tool | Online | Signature/trust verification plus recovery from stripping; consumer UX | Needs upload; not scriptable in CI (no API found in sources) [UNVERIFIED]; vendor-advocacy framing of watermarks |
| Adobe Content Authenticity app | Apply, customise, inspect Content Credentials. Free to use with an Adobe account per help page; beta limits 50 files, 20MB each, JPG/PNG. Sign-in requirement differs between sources. https://helpx.adobe.com/creative-cloud/help/cai/adobe-content-authenticity.html , https://blog.adobe.com/en/publish/2025/04/24/adobe-content-authenticity-now-public-beta-helps-creators-secure-attribution | Free (beta) | Online | Creator-side signing | Producer tool, not a neutral reader |
| Truepic (Vision/Lens) | Enterprise C2PA inspection and capture. Pricing page: Flex minimum $1,000/mo; Standard $1,450/mo at $58/inspection (300 to 5,000 inspections/yr); Enterprise custom; no free tier listed. https://truepic.com/pricing/c2pa . Lens SDK proprietary binary [UNVERIFIED, secondary: search summary] | Proprietary, quote/subscription | Cloud | Compliance-grade, signed, supported | Expensive, per-inspection; shows there is willingness to pay for provenance, but at enterprise tier |
| Google SynthID Detector | Portal that scans uploads for SynthID watermark. At launch: waitlist for journalists/researchers; no API or offline option mentioned; says it cannot identify AI content without a SynthID watermark. https://blog.google/technology/ai/google-synthid-ai-content-detector/ . A secondary report (PetaPixel, Oct 2026) says it opened to everyone and also checks partners' watermarks; official page not read (403) [UNVERIFIED]: https://petapixel.com/2026/10/08/googles-synthid-ai-detector-is-now-freely-available-to-everyone/ | Free portal | Online | Robust pixel-level watermark, survives edits (general SynthID claim; not tested here) | Only detects watermarks of participating vendors; no CI/API found. SynthID Text is open source (Hugging Face Transformers 4.46+) but text only: https://ai.google.dev/responsible/docs/safeguards/synthid |
| ExifTool | Metadata reader/writer. Reads C2PA/JUMBF but does not write it; recommended command `-jumbf:all -G3 -b -j -u -struct`. Licence Artistic or GPL-1+. https://exiftool.org/TagNames/Jpeg2000.html , https://launchpad.net/ubuntu/noble/+source/libimage-exiftool-perl/+copyright | Free | Offline | Ubiquitous; reads XMP/IPTC | Dumps raw tags; no interpretation, no verdict, no schema, Perl dependency |
| Hive AI-generated-content detection | ML classifier returning ai_generated / not_ai_generated. https://docs.thehive.ai/docs/ai-generated-content-detection . Official pricing page says custom; third-party pages cite free tier (100 req/day) and $6 per 1,000 images [UNVERIFIED]: https://thehive.ai/pricing , https://pricingsaas.com/companies/thehive/diffs/2026W24 | Commercial API | Online | Best published scores in one academic test: 98.03% accuracy, 0% FPR, but weaker under adversarial perturbation. https://arxiv.org/html/2402.03214v1 | Probabilistic verdict; scientific-image test gave 6/48 false positives. https://arxiv.org/pdf/2407.10308 |
| Illuminarty | ML detector | Not researched [UNVERIFIED] | Online | n/a | 67.4% false-positive rate on human art in the same study (arXiv 2402.03214); 28/48 false positives on Western blots (arXiv 2407.10308); CBC consumer test got all 3 images wrong. https://www.cbc.ca/1.7482913 |
| General detector reliability | A February 2026 NYT investigation is cited second-hand as finding detectors unreliable [UNVERIFIED]: https://www.diyphotography.net/why-not-trust-ai-image-detectors/ | | | | Supports RenderCheck's "never says not AI" stance |

## 2. Platform labelling

- Meta/Instagram: says it uses C2PA, IPTC and creator disclosure, admits errors; label sometimes lands on real lightly edited photos (PetaPixel 2024 and 2026 pieces: https://petapixel.com/2024/06/25/This-is-What-Makes-Instagram-Flag-Your-Photo-as-Made-With-AI/ , https://petapixel.com/2026/12/03/ai-generated-photos-that-look-real-now-require-a-label-on-instagram/ [UNVERIFIED, snippet only]). A voluntary "AI creator" profile label was tested (Hypebeast, May 2026: https://hypebeast.com/2026/5/instagram-tests-voluntary-ai-creator-label-on-profiles).
- Cross-platform inconsistency, March 2026 study by Indicator as summarised by IPTC: Instagram appears to read IPTC DigitalSourceType but not C2PA; LinkedIn reads C2PA but not IPTC; Pinterest reads IPTC and C2PA partially (missed Google's); YouTube labelled all OpenAI content but missed Meta AI images; TikTok missed Meta AI images. IPTC marks Instagram/LinkedIn readings as inference ("it seems"). Meta AI uses IPTC DigitalSourceType; OpenAI and Gemini use C2PA. https://iptc.org/news/ai-disclosure-on-social-media-a-work-in-progress/
- Stripping: platforms and CDNs frequently strip metadata; CBC/Radio-Canada said CDNs erase C2PA/IPTC on resize (IPTC presentation: https://iptc.org/download/events/phmdc2025/IPTC-PHMDC-2025-Marcos_Armstrong.pdf , snippet-level). The CAI itself concedes it is still common: https://contentauthenticity.org/blog/three-pillars-of-provenance . This is the direct motivation for RenderCheck's diff mode.
- YouTube and TikTok written policies: not found in this research. [UNVERIFIED]

## 3. Regulatory and standards drivers

- EU AI Act Article 50. Commission page: final Code of Practice on Transparency of AI-generated Content published 10 June 2026; Article 50 obligations apply from 2 August 2026; providers must mark outputs in a machine-readable, detectable format; deployers must disclose deepfakes and certain public-interest text; the Code is voluntary but the obligations are legal; compliance by other means must be shown adequate. https://digital-strategy.ec.europa.eu/en/policies/code-practice-ai-generated-content . Multi-layer marking (at least two layers) is described via the IRIS note https://merlin.obs.coe.int/article/10565 [secondary]. Applicability dates quoted from the Commission page; check for later amendments.
- California AI Transparency Act (SB 942 as amended by AB 853): operative date moved to 2 August 2026 per law-firm summaries; covered providers embed latent disclosures and offer a free detection tool; capture-device provisions start 1 January 2028. A later bill (SB 1000) may change the detection-tool obligation; sources conflict, enrolled text not checked [UNVERIFIED]. https://infobytes.orrick.com/2025-10-17/california-delays-its-ai-transparency-act-and-passes-new-content-laws/ , https://www.morganlewis.com/pubs/2026/08/new-california-ai-disclosure-rules-become-operative
- Microsoft Research report (Jan 2026) warns of overreliance on media-integrity methods, per a search summary [UNVERIFIED]: https://www.arxiv.org/pdf/2602.18681
- Other jurisdictions (e.g. China, UK) not researched.
- Implication: producers must now write markers; consumers (platforms, publishers, auditors) need a neutral way to read and test them. Regulation creates demand for checking tools, but it does not by itself oblige anyone to buy a reader; no source found mandates downstream CI checking.

## 4. Personas

| Persona | Job today | Pain | Would adopt / pay |
|---|---|---|---|
| Newsroom / media-asset pipelines | Check incoming images, preserve credentials through CMS/CDN | CDNs strip metadata; mixed C2PA/IPTC | Adopt an offline CLI to gate assets and audit that resizing keeps the claim; likely free OSS use, pay only via support/integration (judgement, not sourced) |
| Design-system and CMS teams | Image pipelines resize/re-encode | Do not know whether the pipeline destroys DigitalSourceType | Strong fit for diff mode plus --fail-on in CI; a regression-test use case |
| Trust and safety engineers | Combine classifiers, hashes, report queues | Classifier false positives; need explainable signals | Use as a cheap first-pass signal feeding a queue; large platforms build in-house |
| E-commerce marketplaces | Policy on AI product photos, seller declarations | Need to flag undeclared AI claims at ingest | Metadata is easily absent, so value is limited to cooperative/obvious cases |
| Researchers | Dataset audits, detector benchmarks | Need a reproducible, honest ground-truth-ish label | Adopt; schema and stable JSON matter |
| AI-agent builders | Agents consume images; need a tool saying what metadata exists | LLMs overclaim "this is real/fake" | MCP tool with conclusive:false is a natural guardrail; low willingness to pay |

Note: personas' payment willingness is analyst judgement; no source quantifies it. Truepic's published prices show enterprise buyers pay for signed, supported C2PA inspection, not for a free offline reader.

## 5. Niche ranking

Strongest: CI and asset-pipeline regression testing ("did our resize/CDN/CMS step preserve the AI-provenance claim?") for media, CMS and design-system teams. Reasons: nobody in the table offers diff plus exit-code gating; documented stripping by CDNs and platforms is the problem; it needs offline, deterministic, schema-stable output; does not compete with signature validators.
Second: AI-agent/MCP guardrail and researcher tooling (cheap, fit the "honest, never says not AI" stance).
Weakest: marketplace/consumer "is this fake?" detection. It collides with ML detectors and Verify tools, relies on metadata that is usually absent, and invites the exact overclaim the project rejects. Also weak: acting as a trust/signature authority (c2patool, Truepic, Adobe own it).

## 6. Features that would raise adoption

1. Optional signature and trust-list validation passthrough (delegating to c2pa-rs) behind a flag, reported separately from the claim (M). Rationale: the most common objection to a no-validation reader; keeps the default honest and offline.
2. GitHub Action / pre-commit / Docker image with --fail-on and SARIF or JUnit output (S). Makes the CI niche one-line adoptable.
3. Directory/batch mode with a before/after folder diff and a summary table (M). Pipeline audits operate on thousands of assets.
4. WebP, AVIF, HEIC, TIFF and video-container coverage, and recognising Google's/OpenAI/Meta variants per the IPTC study (M to L). Platforms miss Google's C2PA assertions, so correct parsing of all major generators is a differentiator.
5. Pipeline-stage report: names which stage (e.g. resize, CDN) dropped the claim, with ready recipes for ImageMagick, libvips, Cloudflare/Imgix style transforms (M). Turns diff into root-cause.
6. Language bindings or WASM (Python and Node packages, browser build) (M to L). Matches how c2pa-python and c2pa-js are consumed.
7. Compliance-evidence export: stable JSON/SARIF report mapped to marking checks relevant to the EU Code and California Act, worded as "metadata present", not "compliant" (S to M). Gives regulatory-driven buyers an artefact without legal claims.
8. Published conformance corpus and comparison against c2patool/ExifTool outputs (M). Builds trust and gives researchers reproducibility.
9. Detector-agnostic hook: accept third-party detector scores into the report without merging verdicts (S). Positions the tool as the honest record, not a competitor.

## 7. Claims to avoid

- Any "detects AI images" or "not AI" claim; do not equate no_provenance_found with authentic (the project already guards this; SynthID itself says absence of watermark proves nothing: Google blog above).
- "Verifies authenticity" or "validates C2PA" (no signature validation).
- "Compliant with EU AI Act/California law" (the Code is voluntary and compliance is assessed case by case: Commission page above).
- "Survives resize" as a general guarantee; only report per-file observed results.
- Accuracy, speed or market-size numbers without a benchmark (none exist in sources).
- Statements about YouTube/TikTok behaviour (not verified); platform reading behaviour from IPTC is itself inferred.
- Claiming c2patool lacks features without checking its current docs.
- Quoting Hive/Illuminarty accuracy as a general figure; results are domain-specific.

## 8. Gaps

Not verified: c2patool current feature list and docs (fetch failed), SynthID Detector official 2026 availability, SB 1000 outcome, YouTube/TikTok policies, C2PA spec trust-list governance, any market-size data, paying-customer evidence for an offline OSS reader.
