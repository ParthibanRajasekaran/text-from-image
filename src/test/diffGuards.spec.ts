import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ES module without types
import { checkDiff, checkProtectedPaths, parseDiff } from '../../scripts/guards/diff-rules.mjs';

const diff = (path: string, added: string[] = [], removed: string[] = []) =>
  [
    `diff --git a/${path} b/${path}`,
    `--- a/${path}`,
    `+++ b/${path}`,
    '@@ -1 +1 @@',
    ...removed.map((l) => `-${l}`),
    ...added.map((l) => `+${l}`),
    '',
  ].join('\n');
const rules = (text: string, allow: string[] = []) =>
  (checkDiff(text, { allow: new Set(allow) }) as { rule: string }[]).map((v) => v.rule);

describe('change-safety-gates: diff rules', () => {
  it('change-safety-gates: Skipped test added', () => {
    for (const line of [
      "  it.skip('x', () => {});",
      "describe.only('x', () => {});",
      "it.todo('x');",
      "it.skipIf(!built)('x', () => {});",
      "xit('x', () => {});",
      "test.fails('x', () => {});",
    ]) {
      expect(rules(diff('packages/rendercheck/__tests__/a.spec.ts', [line])), line).toEqual(['no-skipped-tests']);
    }
    expect(rules(diff('src/a.ts', ["it.skip('x')"]))).toEqual([]);
  });

  it('change-safety-gates: Tests removed', () => {
    const p = 'packages/rendercheck/__tests__/a.spec.ts';
    expect(rules(diff(p, [], ["  it('a', () => {", "  it('b', () => {"]))).toEqual(['no-removed-tests']);
    expect(rules(diff(p, ["  it('a', () => {"], ["  it('a old', () => {"]))).toEqual([]);
    expect(rules(diff(p, ["  it('a', () => {", "  it('b', () => {"], ["  it('c', () => {"]))).toEqual([]);
    expect(rules(diff(p, [], ["  test.each([1])('a', () => {"]))).toEqual(['no-removed-tests']);
  });

  it('change-safety-gates: Floor lowered', () => {
    const p = 'packages/rendercheck/__tests__/core-verification-traceability.spec.ts';
    const floor = (n: number) => `  expect(titles.length).toBeGreaterThanOrEqual(${n});`;
    expect(rules(diff(p, [floor(11)], [floor(12)]))).toEqual(['no-lower-floor']);
    expect(rules(diff(p, [], [floor(12)]))).toEqual(['no-lower-floor']);
    expect(rules(diff(p, [floor(12)], [floor(12)]))).toEqual([]);
    expect(rules(diff(p, [floor(13)], [floor(12)]))).toEqual([]);
    expect(rules(diff('packages/rendercheck/__tests__/a.spec.ts', [floor(1)], [floor(5)]))).toEqual([]);
  });

  it('change-safety-gates: Bare lint suppression', () => {
    expect(rules(diff('src/a.ts', ['// eslint-disable-next-line no-console']))).toEqual(['no-bare-lint-suppression']);
    expect(rules(diff('src/a.ts', ['/* eslint-disable */']))).toEqual(['no-bare-lint-suppression']);
    expect(rules(diff('src/a.ts', ['// eslint-disable-next-line no-console -- the CLI prints']))).toEqual([]);
    expect(rules(diff('README.md', ['eslint-disable']))).toEqual([]);
  });

  it('change-safety-gates: Harmless change passes', () => {
    const p = 'packages/rendercheck/__tests__/core-verification-traceability.spec.ts';
    const text = [
      diff(p, ["  it('renamed', () => {", "  it('added', () => {", '  expect(n).toBeGreaterThanOrEqual(13);'], ["  it('old name', () => {", '  expect(n).toBeGreaterThanOrEqual(12);']),
      diff('src/a.ts', ['// eslint-disable-next-line no-console -- reason given']),
    ].join('');
    expect(rules(text)).toEqual([]);
  });

  it('change-safety-gates: One rule approved', () => {
    const text = [
      diff('packages/rendercheck/__tests__/a.spec.ts', ["it.skip('x', () => {});"]),
      diff('packages/rendercheck/__tests__/x-traceability.spec.ts', [], ['expect(n).toBeGreaterThanOrEqual(3);']),
    ].join('');
    expect(rules(text).sort()).toEqual(['no-lower-floor', 'no-skipped-tests']);
    expect(rules(text, ['no-skipped-tests'])).toEqual(['no-lower-floor']);
  });

  it('parses file paths for additions and deletions', () => {
    const files = parseDiff(
      'diff --git a/x.ts b/x.ts\n--- a/x.ts\n+++ /dev/null\n@@ -1 +0,0 @@\n-gone\ndiff --git a/y.ts b/y.ts\n--- /dev/null\n+++ b/y.ts\n@@ -0,0 +1 @@\n+new\n',
    );
    expect(files.map((f: { path: string }) => f.path)).toEqual(['x.ts', 'y.ts']);
    expect(files[0].removed).toEqual(['gone']);
    expect(files[1].added).toEqual(['new']);
  });
});

describe('change-safety-gates: api baseline', () => {
  const p = 'packages/rendercheck/api.baseline.json';
  it('change-safety-gates: Baseline line removed', () => {
    expect(rules(diff(p, [], ['    "value verifyText",']))).toEqual(['api-baseline-shrunk']);
    expect(rules(diff(p, ['    "value verifyText2",'], ['    "value verifyText",']))).toEqual(['api-baseline-shrunk']);
    expect(rules(diff(p, [], ['    "value verifyText",']), ['api-baseline-shrunk'])).toEqual([]);
  });

  it('change-safety-gates: Baseline line added', () => {
    expect(rules(diff(p, ['    "value newThing",', '    "value verifyText"'], ['    "value verifyText"']))).toEqual([]);
    expect(rules(diff(p, ['    "value verifyText",'], ['    "value verifyText"']))).toEqual([]);
    expect(rules(diff(p, ['    "value brandNew",']))).toEqual([]);
  });
});

describe('change-safety-gates: protected paths', () => {
  it('change-safety-gates: Workflow edited', () => {
    const hits = checkProtectedPaths(['.github/workflows/quality.yml', 'README.md'], []);
    expect(hits.map((h: { file: string }) => h.file)).toEqual(['.github/workflows/quality.yml']);
    for (const f of [
      '.github/CODEOWNERS',
      'scripts/guards/diff-rules.mjs',
      'scripts/check-diff-guards.mjs',
      'src/test/developerPositioning.spec.ts',
      'packages/rendercheck/__tests__/core-verification-traceability.spec.ts',
      'packages/rendercheck/__tests__/mcp-schemas.snapshot.json',
      'openspec/specs/ai-image-provenance/spec.md',
      'packages/rendercheck/api.baseline.json',
      'packages/rendercheck/scripts/api-surface.mjs',
      'AGENTS.md',
    ]) {
      expect(checkProtectedPaths([f], []), f).toHaveLength(1);
    }
    expect(checkProtectedPaths(['.github/workflows/quality.yml'], ['maintainer-approved'])).toEqual([]);
  });

  it('change-safety-gates: Ordinary file edited', () => {
    expect(checkProtectedPaths(['pages/Home.tsx', 'packages/rendercheck/src/core/text.ts', 'README.md'], [])).toEqual([]);
  });
});

describe('change-safety-gates: rules file', () => {
  it('change-safety-gates: Rules file present', async () => {
    const { readFileSync } = await import('node:fs');
    const agents = readFileSync('AGENTS.md', 'utf8');
    expect(agents).toContain('conclusive');
    expect(agents).toContain('openspec validate');
    expect(readFileSync('CLAUDE.md', 'utf8')).toContain('AGENTS.md');
    expect(readFileSync('.github/copilot-instructions.md', 'utf8')).toContain('AGENTS.md');
  });
});
