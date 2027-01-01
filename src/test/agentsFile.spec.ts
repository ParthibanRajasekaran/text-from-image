import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const MAX_LINES = 150;

/** Backticked tokens that look like repository paths (contain a slash and a known root or extension). */
export function pathsNamed(markdown: string): string[] {
  const tokens = [...markdown.matchAll(/`([^`\s]+)`/g)].map((m) => m[1]);
  return tokens.filter((t) => /^(\.?[A-Za-z0-9_-]+\/)[^*<>{}$]*$/.test(t) || /^[A-Za-z0-9_.-]+\.(md|json|mjs|ts|yml)$/.test(t)).map((t) => t.replace(/[.,:;]+$/, ''));
}

/** `npm run <script>` names in backticks. */
export function scriptsNamed(markdown: string): string[] {
  return [...markdown.matchAll(/npm run ([a-z:-]+)/g)].map((m) => m[1]);
}

describe('change-safety-gates: rules file', () => {
  const agents = read('AGENTS.md');

  it('change-safety-gates: Rules file too long', () => {
    expect(agents.split('\n').length).toBeLessThanOrEqual(MAX_LINES);
  });

  it('change-safety-gates: Rules file names a missing path', () => {
    const missing = pathsNamed(agents).filter((p) => !existsSync(join(root, p)) && !existsSync(join(root, 'packages/rendercheck', p)));
    expect(missing).toEqual([]);
    const scripts = { ...JSON.parse(read('package.json')).scripts, ...JSON.parse(read('packages/rendercheck/package.json')).scripts };
    expect(scriptsNamed(agents).filter((s) => !(s in scripts))).toEqual([]);
  });

  it('detects a missing path and a missing script in a sample', () => {
    const sample = 'See `docs/does-not-exist.md` and `scripts/check-diff-guards.mjs`. Run `npm run nope` or `npm run check:copy`.';
    expect(pathsNamed(sample)).toEqual(['docs/does-not-exist.md', 'scripts/check-diff-guards.mjs']);
    expect(pathsNamed(sample).filter((p) => !existsSync(join(root, p)))).toEqual(['docs/does-not-exist.md']);
    expect(scriptsNamed(sample)).toEqual(['nope', 'check:copy']);
  });

  it('change-safety-gates: Scoped rules present', () => {
    for (const dir of ['packages/rendercheck/src/provenance', 'packages/rendercheck/src/core']) {
      expect(existsSync(join(root, dir, 'AGENTS.md')), dir).toBe(true);
      // A scoped CLAUDE.md only points to the rules; it must not add rules of its own.
      expect(read(`${dir}/CLAUDE.md`).split('\n').filter((l: string) => l.trim()).length).toBeLessThanOrEqual(3);
      expect(read(`${dir}/CLAUDE.md`)).toContain('AGENTS.md');
      expect(read(`${dir}/AGENTS.md`).split('\n').length).toBeLessThanOrEqual(MAX_LINES);
    }
  });
});
