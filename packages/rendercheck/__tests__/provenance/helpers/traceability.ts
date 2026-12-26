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

export interface ParsedRequirement {
  /** The first word of the `## ` heading the requirement sits under, for example ADDED or MODIFIED. */
  section: string;
  name: string;
  scenarios: string[];
}

/** Every `### Requirement:` block with its scenario names, in file order. */
export function parseRequirements(markdown: string): ParsedRequirement[] {
  const out: ParsedRequirement[] = [];
  let section = '';
  let current: ParsedRequirement | undefined;
  for (const line of markdown.split('\n')) {
    const h2 = /^## (\S+)/.exec(line);
    if (h2) {
      section = h2[1];
      current = undefined;
      continue;
    }
    const req = /^### Requirement: (.+)$/.exec(line);
    if (req) {
      current = { section, name: req[1].trim(), scenarios: [] };
      out.push(current);
      continue;
    }
    const sc = /^#### Scenario: (.+)$/.exec(line);
    if (sc && current) current.scenarios.push(sc[1].trim());
  }
  return out;
}

/**
 * The scenario keys of one capability once a change is applied to its main spec. A requirement in
 * the change replaces the main requirement of the same name (so a modified requirement is counted
 * once), and a requirement under REMOVED is dropped. Either text may be missing.
 */
export function mergeScenarioKeys(capability: string, mainMarkdown: string | undefined, deltaMarkdown: string | undefined): string[] {
  const byName = new Map<string, string[]>();
  for (const r of parseRequirements(mainMarkdown ?? '')) byName.set(r.name, r.scenarios);
  for (const r of parseRequirements(deltaMarkdown ?? '')) {
    if (r.section === 'REMOVED') byName.delete(r.name);
    else byName.set(r.name, r.scenarios);
  }
  return [...new Set([...byName.values()].flat())].map((s) => `${capability}: ${s}`);
}

/** Every scenario key of the capabilities a change touches: its delta specs merged with the main specs. */
export function changeScenarioKeys(repoRoot: string, change: string): string[] {
  const changes = path.join(repoRoot, 'openspec', 'changes');
  const archive = path.join(changes, 'archive');
  const archived = fs.existsSync(archive) ? fs.readdirSync(archive).sort().filter((d) => d.endsWith(`-${change}`)) : [];
  const home = fs.existsSync(path.join(changes, change)) || !archived.length ? path.join(changes, change) : path.join(archive, archived[archived.length - 1]);
  const deltaRoot = path.join(home, 'specs');
  const capabilities = fs.existsSync(deltaRoot) ? fs.readdirSync(deltaRoot).sort() : [];
  const read = (file: string): string | undefined => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined);
  return capabilities.flatMap((capability) =>
    mergeScenarioKeys(capability, read(path.join(repoRoot, 'openspec', 'specs', capability, 'spec.md')), read(path.join(deltaRoot, capability, 'spec.md'))),
  );
}
