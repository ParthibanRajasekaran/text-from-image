# Proposal

## Why

The product owner and QA rounds of 2026-12-28 found places where the site and the examples say things that are not true or lead nowhere. `/jpg-to-excel` and `/jpg-to-word` promise `.xlsx` and `.docx` exports, table detection and handwriting support that do not exist, in the body and in the FAQ structured data that search engines show. Four guide pages tell people to use an upload area that is no longer on the home page. `/contact` is the retired TextFromImage product and promises replies within 2 business days and 24 hours, which contradicts `/security` and `SECURITY.md`. The example GitHub workflow points at an Action ref that does not exist, so copying it fails at job setup. The site has a rule against unbacked claims but no check that covers these pages.

## What Changes

- The four guide pages (`/jpg-to-word`, `/jpg-to-excel`, `/extract-text-from-image`, `/copy-text-from-image`) become short guides built from one shared component. They say what the free image to text tool does today: reads one image in the browser, English, plain text to copy or save as `.txt`. They link to the tool and make no export, table or handwriting promises.
- `/contact` describes RenderCheck, promises no response time, and points security reports to the Security page.
- The example workflow and the package README use a real Action ref (a release tag or a commit SHA), and a test fails on a ref that does not exist.
- A new spec and tests keep these statements true.

Out of scope: deciding whether to keep, redirect or remove the converter pages (needs Search Console data), the two older converter tool pages, other stale pages (About, Product, Developers) and the unknown-URL status code.

## Capabilities

### New Capabilities
- `site-content-accuracy`: what the tool guides, the contact page and the example workflow are allowed to say.

### Modified Capabilities

## Impact

- `components/guides/ToolGuide.tsx` (new), `pages/{JpgToWord,JpgToExcelGuide,ExtractTextFromImage,CopyTextFromImageGuide,Contact}.tsx`, removal of the unused `pages/JpgToWordGuide.tsx`, `packages/rendercheck/examples/github-actions.yml`, `packages/rendercheck/README.md`.
- Tests: new `src/test/siteContentAccuracy.spec.tsx` and its traceability test; `src/test/contact.route.spec.tsx` link text.
