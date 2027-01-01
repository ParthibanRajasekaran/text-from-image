## Decisions

**Read added lines only.** Existing content is not re-judged, so the rules do not fail old files. Only what a pull request adds is read.

**Patterns by shape, with a short allowlist.** Tokens by their published prefixes (`ghp_`, `github_pat_`, `npm_`, `AKIA`, `xox*-`), private keys by their header, and a generic `key = "long value"` assignment. Home paths match `/Users/<name>/`, `/home/<name>/` and `C:\Users\<name>\`, except placeholder names (`runner`, `user`, `you`, `name`, `username`, `example`). Emails are allowed when they are `noreply` addresses or `example` domains.

**Files by name.** `.env`, `.env.*` (not `.env.example`), `*.pem`, `*.key`, `*.p12`, `id_rsa*`, `.npmrc`, `.git-credentials` fail by path, so an empty-looking file is still caught.

**Tests build their samples.** The test file assembles secret-shaped strings from pieces, so the repository's own scanners do not flag it and the rules are still exercised with full-shape input.

**Size and truth for the rules file.** 150 lines is short enough to read in full. The drift test extracts backticked tokens that look like repository paths and `npm run` scripts, and fails when one does not exist. A rule for a sensitive area moves to a scoped file next to that code.

## Risks

- False positives on documentation that shows a token format. The label `allow:no-secrets` covers it, and the fix is usually a placeholder.
- The drift test reads path-like tokens; a path written in prose without backticks is not checked.
