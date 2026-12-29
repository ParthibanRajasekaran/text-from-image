# Design

## Decisions

1. **One guide component.** The four pages had 150 to 440 lines of generic copy each, much of it describing features that do not exist (a History feature, keyboard shortcuts, Excel and Word export, speed figures, many image formats). A single `ToolGuide` component with a short, factual body per page replaces them, so the claims live in one place and a test can scan them.
2. **Describe the tool, not the keyword.** The pages keep their URLs, titles and canonical links so search results do not break, but the titles say "text for Word" and "text for Excel", which is what the tool does.
3. **The tool stays on its own page.** Guides link to `/image-to-text`. Whether the guides survive at all is a separate decision that needs Search Console data.
4. **Contact: no time promises.** The project has one maintainer. The page points to GitHub issues and email, and says replies are best effort. Security reports go through the Security page, which carries the acknowledgement time from `SECURITY.md`.
5. **Action ref.** The repository has no moving major tag. The example uses the release tag of the current SDK, and the README says to use a release tag or a commit SHA. Existence of the tag is checked against the changelog heading for that version.

## Risks

- Search ranking for the converter terms may move because the pages are shorter. Mitigation: URLs and canonicals are unchanged; the pages stop promising things the tool does not do.
- The tag in the example goes stale as releases ship. Mitigation: it is a real, older tag, which still works; the README explains how to pick one.
