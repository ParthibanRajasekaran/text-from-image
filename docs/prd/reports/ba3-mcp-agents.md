# ba3-mcp-agents: MCP and coding-agent ecosystem as channel and market for RenderCheck

Method: WebSearch summaries plus one direct fetch (official registry page). Most directory comparisons are vendor-adjacent or affiliate blogs; their numbers conflict. Items marked [UNVERIFIED] were not confirmed on a primary page. No figures here are invented; no listing-count claims are repeated as fact.

## 1. Channels

### Official MCP Registry (primary, legitimate)
- Official, centralized metadata repo for public MCP servers; currently "in preview", breaking changes or data resets possible. https://modelcontextprotocol.io/registry/about
- Hosts metadata only; package must be on npm/PyPI/NuGet/MCPB first; npm ownership proven by `mcpName` in package.json matching server.json name. https://modelcontextprotocol.io/registry/quickstart , https://modelcontextprotocol.io/registry/package-types.md
- It is "intended to be consumed primarily by downstream aggregators"; host apps are not meant to read it directly. So being in it is a precondition for aggregator pickup, not itself a discovery surface for end users. https://modelcontextprotocol.io/registry/about
- Security scanning is delegated to package registries and aggregators; registry does namespace auth and manual takedown. Same URL.
- Implication: RenderCheck is listed, so the cheap step is done. Registry metadata quality (description, repo link, icon) flows downstream.

### Third-party directories
Source quality caveat: the comparisons (https://www.descope.com/blog/post/mcp-directories , https://www.apideck.com/blog/mcp-server-directories , https://resources.rework.com/tools/ai-data-infra/best-mcp-registries-and-directories-2026) are vendor/SEO content; counts range wildly and statuses conflict.
- Glama: described as curation-oriented with automated A-F quality grades; free listing, paid boosts offered. Treat as a real channel; the grade is a trust signal worth earning. (search summary of comparison posts; Glama's own page not fetched) [UNVERIFIED on primary]
- Smithery: one source says its hosted proxy shut down 31 Oct 2026 and it is now a plain directory under Arcade.dev. Low value for a local stdio tool; verify before investing. https://composio.dev/blog/smithery-alternative [UNVERIFIED]
- PulseMCP: listed among the official registry's backers on the registry page (https://modelcontextprotocol.io/registry/about). Sources disagree on whether it accepts new submissions. [UNVERIFIED] Likely auto-ingests from official registry.
- mcp.so: purpose-built directory with a submit button; also lists agent skills. [UNVERIFIED primary]
- mcpservers.org: community list tied to the punkpeye awesome-mcp-servers GitHub list (a curated PR-based list). Cheap and legitimate (one PR). [UNVERIFIED primary]
- mcp.market (MCP Market) and Serverdex (serverdex.io): both describe themselves as indexing the official registry in bulk (Serverdex "41,000+", MCP Market "48,236" are their own claims). I found no evidence of scandal, but also no proof they are a source of real users; treat as passive scrape-style aggregators: no action needed beyond being in the registry. https://www.everydev.ai/tools/mcp-market , https://mcpservers.org/servers/serverdex-io-developers [UNVERIFIED on traffic]
- Rule of thumb: legitimate = has submission/verification, quality signals, or is tied to the official registry/awesome list. Pure auto-ingest sites and "submit for a backlink/paid placement" sites are not worth effort. One commenter's description of bulk directories: "a search engine over GitHub" (https://www.apideck.com/blog/mcp-server-directories).
- Do not pay for boosted listings pre-traction.

### Client-native install surfaces (higher intent than directories)
- Claude Code: `claude mcp add`, scopes local/user/project, project scope writes `.mcp.json`. https://code.claude.com/docs/en/mcp
- Cursor: `cursor://anysphere.cursor-deeplink/mcp/install?name=..&config=<base64>` and an "Add to Cursor" button generator. https://cursor.com/docs/mcp/install-links ; a forum thread reports the install card broken after a UI migration (check before relying). https://forum.cursor.com/t/mcp-installation-deeplink-broken/167870
- VS Code: `.vscode/mcp.json` with top-level `servers`; `--add-mcp` CLI; docs warn to review publisher. https://code.visualstudio.com/docs/agent-customization/mcp-servers . `vscode:mcp/install?` link seen only in a vendor example; canonical doc not found [UNVERIFIED]. Newer docs mention a portable workspace `.mcp.json` format. https://code.visualstudio.com/docs/agents/reference/mcp-configuration
- Codex: `~/.codex/config.toml`, `[mcp_servers.<name>]`, `codex mcp add name -- npx -y pkg`; shared by CLI and IDE extension. https://developers.openai.com/codex/mcp
- Cline: submission via issue in cline/mcp-marketplace repo (repo URL, 400x400 PNG, reason); llms-install.md optional; BUT Cline docs say the browse/install surface was removed from the SDK-backed VS Code extension, so value is uncertain. https://docs.cline.bot/mcp/mcp-marketplace.md [UNVERIFIED current state]
- Windsurf: not researched in this pass; mark gap.

## 2. How developers find and choose (evidence is thin)
- I found no survey measuring MCP server selection criteria. [GAP]
- Practitioner guidance: stars are a weak discovery/maintenance signal; reviewers check permissions, data handling, dependencies and maintenance. https://dev.to/wwqking/how-i-find-mcp-servers-that-are-actually-maintained-3omn , https://mailtrap.io/blog/mcp-server-security/
- Enterprise: one article reports Salesforce developers may only use security-approved MCP servers. https://venturebeat.com/ai/5-key-questions-your-developers-should-be-asking-about-mcp
- Pragmatic Engineer reports internal MCP server use far exceeds public use, so public stars/listings undercount real adoption. https://newsletter.pragmaticengineer.com/p/mcp-deepdive
- Inference (labelled as mine): an offline, no-network, no-credentials tool has an unusually easy security story relative to most MCP servers; that is the main differentiator to lead with, provided it is demonstrably true (see risks).

## 3. Agent verification / QA space
- Verification is a major failure locus: one blog claims verification/feedback errors cause 39.3% of genuine computer-use agent failures vs 13.9% for grounding/execution (single vendor blog, unreviewed). https://www.testmuai.com/blog/computer-use-agents/ [UNVERIFIED methodology]
- Research favours programmatic postcondition checks over model-as-judge; a screenshot shows appearance, not saved state. https://www.arxiv.org/pdf/2511.17131 , https://www.ai.engineer/topics/computer-use. This bounds RenderCheck's claim: it verifies what is rendered, not underlying state.
- Vision-based self-correction feedback improves agent reliability (arXiv 2511.20067). https://arxiv.org/pdf/2511.20067v1
- Adjacent tools: native-devtools-mcp (screenshots, OCR, click, template matching, find_text) is a direct overlap on OCR-for-agents. https://docs.rs/crate/native-devtools-mcp/0.10.1/source/AGENTS.md ; Warp documents agent UI feedback loops https://docs.warp.dev/agent-platform/warp-agents/capabilities-overview/computer-use ; Eggplant (Keysight) combines CV and OCR for classic UI test automation https://www.keysight.com/au/en/use-cases/automate-ui-testing-with-visual-verification.html
- Not researched deeply: guardrail and eval frameworks (gap).

### Where RenderCheck fits (analysis)
A cheap, deterministic, local assertion step in the agent loop: after the agent changes UI code or drives a browser/desktop, screenshot -> verify_text("expected strings") -> pass/fail with evidence, without sending pixels to a hosted vision model. Complements Playwright/computer-use (which produce the screenshot) and DOM assertions (which RenderCheck cannot replace). Provenance tools fit "is this screenshot/asset what it claims" for evidence in PRs and bug reports; the metadata claim only, not authenticity (keep honest wording).

## 4. Top no-budget distribution actions (ranked)
1. Make the registry entry excellent: description, README top-of-page, working `npx`/`uvx` one-liner, version tags. Downstream aggregators ingest it.
2. One-click install snippets per client in README (Claude Code `claude mcp add`, Cursor deeplink, VS Code, Codex TOML, generic JSON), tested on a clean machine.
3. PR to the awesome-mcp-servers list; submit to Glama and mcp.so; check Cline issue process; skip pure scraper sites.
4. Publish 2-3 concrete agent-workflow write-ups (below) with a screenshot/GIF; post where agent builders read (dev.to, relevant GitHub discussions). Content, not link-exchange.
5. Earn the trust signals: SECURITY.md, signed/provenance npm publish, pinned deps, a short "what this server can and cannot do" page (no network, no file writes outside X).
6. Add a CI GitHub Action example so non-agent users find it too.

## 5. Integration docs that matter
One `docs/integrations/` page each: Claude Code, Cursor, VS Code (Copilot agent mode), Codex, Cline, Windsurf (needs research), plus a "any MCP client" generic stdio block. Each: install, config location, a first prompt to paste, expected output, troubleshooting (OCR engine missing, path permissions). Sources for config shapes are in section 1.

## 6. Example workflows
- Fix-and-verify loop: agent edits a React/HTML string, Playwright screenshots, verify_text asserts copy appears (catches i18n/truncation/clipped text).
- Computer-use sanity gate: before the agent clicks "Confirm", read_text on the dialog to confirm the amount/recipient shown.
- PR evidence: screenshot attached to PR, check_provenance reports what metadata claims (editor, timestamps, GPS present) before posting publicly (privacy scrub check).
- Reported-bug triage: user pastes screenshot; read_text extracts error text for search without uploading the image.
- Provenance comparison: compare_provenance between before/after assets in design handoff.

## 7. What to measure honestly
- npm/PyPI download counts (note bots/mirrors inflate); GitHub stars as vanity; issues opened by strangers; install-snippet copy clicks if docs site has privacy-respecting analytics; registry/Glama grade; number of external repos referencing it in config (GitHub code search for the package name). No telemetry in the tool itself (consistent with offline posture). Report n small, state confidence. Per Pragmatic Engineer, private use is invisible, so downloads under-count.

## 8. Risks
- Tool-description injection / poisoning: descriptions load into model context; OWASP MCP Top 10 treats it as MCP03. Keep descriptions short, factual, no instructions to the model beyond usage. Outputs from OCR are untrusted text that may contain prompt injection (screen text can say "ignore instructions"); wrap/label OCR output as data. https://owasp.org/www-project-mcp-top-10/2025/MCP03-2025%E2%80%93Tool-Poisoning
- Rug-pull/pinning: scanners hash descriptions on first scan and alert on change; stability of descriptions between versions is a feature. https://invariantlabs.ai/blog/introducing-mcp-scan ; Snyk's successor snyk-agent-scan https://github.com/snyk/agent-scan (reports say descriptions are shared with Snyk [UNVERIFIED])
- Supply chain: postmark-mcp (Sept 2025) is widely described as the first real malicious MCP server, an npm impersonation. Defensive moves: namespace-verified registry name, provenance-attested publishes, tiny dependency tree, explicit README warning on lookalike packages. https://thehackernews.com/2025/09/first-malicious-mcp-server-found.html , https://snyk.io/blog/malicious-mcp-server-on-npm-postmark-mcp-harvests-emails
- Single-maintainer bus factor is itself a trust flag for enterprise reviewers.
- Registry is in preview; data resets possible. https://modelcontextprotocol.io/registry/about
- Cline and Cursor install surfaces have shown breakage (sources above).
- Overclaiming: provenance reads metadata claims only, which are trivially editable; OCR is probabilistic. Keep copy honest.

## 9. Feature/content candidates (effort S/M/L)
1. Per-client install matrix page with tested one-liners and deeplinks. Rationale: lowest friction, biggest adoption lever. S
2. "What this server can/cannot do" security page + SECURITY.md + npm provenance publish. Rationale: differentiator against supply-chain fears. S
3. Prompt-injection-safe output mode: OCR text returned in a clearly delimited, labelled data envelope; documented. Rationale: screen text is attacker-controlled input to the agent. M
4. Playwright/computer-use recipe repo (screenshot -> verify_text assertions, with a failing/passing demo). Rationale: shows exact fit in the loop. M
5. GitHub Action / CLI mode for CI assertions (non-agent users). Rationale: widens market beyond MCP; evidence at PR time. M
6. Structured pass/fail result with bounding boxes and annotated image output. Rationale: agents and humans can debug mismatches; reduces "OCR said no" opacity. M
7. Provenance "privacy scrub check" workflow and content post (GPS/device/software fields before sharing screenshots). Rationale: concrete non-agent hook for check_provenance. S
8. Stable, versioned tool descriptions with changelog and a test that hashes them. Rationale: plays well with pinning scanners. S
9. Submit/verify on Glama, mcp.so, awesome list; track resulting grade. Rationale: legitimate discovery, free. S
10. Comparison honesty page vs native-devtools-mcp and DOM/Playwright assertions (when not to use RenderCheck). Rationale: credibility with reviewers. S
11. Windsurf and Cline docs after confirming current install paths. S (research gap)
