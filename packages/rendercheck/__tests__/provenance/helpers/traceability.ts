/**
 * Reads the scenario headings of the three provenance specs and checks that each has a test whose
 * title is exactly "<capability>: <scenario name>".
 */
import fs from 'node:fs';
import path from 'node:path';

export const CAPABILITIES = ['ai-image-provenance', 'provenance-cli', 'provenance-mcp'];
const CHANGE = 'add-ai-image-provenance';

/** The spec file of each capability: inside the change while it is open, in openspec/specs once archived. */
export function findSpecDirs(repoRoot: string): Array<{ capability: string; file: string }> {
  const found: Array<{ capability: string; file: string }> = [];
  for (const capability of CAPABILITIES) {
    const candidates = [
      path.join(repoRoot, 'openspec', 'changes', CHANGE, 'specs', capability, 'spec.md'),
      path.join(repoRoot, 'openspec', 'specs', capability, 'spec.md'),
    ];
    const file = candidates.find((c) => fs.existsSync(c));
    if (file) found.push({ capability, file });
  }
  return found;
}

/** "<capability>: <scenario name>" for every `#### Scenario:` heading. */
export function scenarioKeys(capability: string, markdown: string): string[] {
  return [...markdown.matchAll(/^#### Scenario: (.+)$/gm)].map((m) => `${capability}: ${m[1].trim()}`);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The keys that no source text names as a complete quoted test title. */
export function uncovered(keys: string[], sources: string[]): string[] {
  const text = sources.join('\n');
  return keys.filter((key) => !new RegExp(`(['"\`])${escape(key)}\\1`).test(text));
}
