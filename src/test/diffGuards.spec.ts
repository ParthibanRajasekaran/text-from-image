import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ES module without types
import { baselineLost, checkDiff, checkProtectedPaths, parseDiff } from '../../scripts/guards/diff-rules.mjs';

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

  it('exempts only the rule files from the skip and suppression rules', () => {
    for (const f of ['src/test/diffGuards.spec.ts', 'scripts/guards/diff-rules.mjs']) {
      expect(rules(diff(f, ["it.skip('x');", '// eslint-disable-next-line no-console']))).toEqual([]);
    }
    expect(rules(diff('src/test/other.spec.ts', ["it.skip('x');"]))).toEqual(['no-skipped-tests']);
    expect(rules(diff('scripts/guards/other.mjs', ['// eslint-disable-next-line no-console']))).toEqual(['no-bare-lint-suppression']);
    expect(rules(diff('src/test/diffGuards.spec.ts', [], ["  it('a', () => {", "  it('b', () => {"]))).toEqual(['no-removed-tests']);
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

// Raw git output forms the parser must survive.
const raw = (header: string[], added: string[]) => ['diff --git a/x b/x', ...header, '@@ -0,0 +1 @@', ...added.map((l) => `+${l}`), ''].join('\n');

describe('change-safety-gates: rules read diffs reliably', () => {
  it('change-safety-gates: Path with spaces', () => {
    const spaced = raw(['--- a/src/a b.spec.ts', '+++ b/src/a b.spec.ts\t'], ["it.skip('x');"]);
    expect(rules(spaced)).toEqual(['no-skipped-tests']);
    const quoted = raw(['--- "a/src/\\"q\\".spec.ts"', '+++ "b/src/\\"q\\".spec.ts"'], ["it.skip('x');"]);
    expect((parseDiff(quoted) as { path: string }[])[0].path).toBe('src/"q".spec.ts');
    expect(rules(quoted)).toEqual(['no-skipped-tests']);
  });

  it('change-safety-gates: Header-like content line', () => {
    const text = raw(['--- a/src/a.spec.ts', '+++ b/src/a.spec.ts'], ['/*', '++ b/README.md', '*/', "it.skip('x');"]);
    const files = parseDiff(text) as { path: string; added: string[] }[];
    expect(files.map((f) => f.path)).toEqual(['src/a.spec.ts']);
    expect(files[0].added).toHaveLength(4);
    expect(rules(text)).toEqual(['no-skipped-tests']);
  });

  it('change-safety-gates: Other skip forms', () => {
    for (const line of ["it.concurrent.skip('x', f);", "describe.sequential.skip('x', f);", "test.fixme('x', f);", "ctx.skip();", "  .skip('x', () => {});", "it['skip']('x', f);", "test.describe.only('x', f);"]) {
      expect(rules(diff('e2e/a.spec.ts', [line])), line).toEqual(['no-skipped-tests']);
    }
    expect(rules(diff('e2e/a.spec.ts', ["it('skips the intro', () => {});", 'const skipped = true;']))).toEqual([]);
  });

  it('change-safety-gates: Baseline reordered', () => {
    const before = { a: ['x', 'y'], b: ['z'] };
    expect(baselineLost(before, { a: ['x'], b: ['z', 'y'] })).toEqual(['[a] y']);
    expect(baselineLost(before, { a: ['y', 'x', 'n'], b: ['z'] })).toEqual([]);
    expect(baselineLost(before, { a: ['x', 'y'] })).toEqual(['[b] z']);
    const v = checkDiff('', { baseline: { before, after: { a: ['x'], b: ['z', 'y'] } } });
    expect(v.map((x: { rule: string }) => x.rule)).toEqual(['api-baseline-shrunk']);
    expect(checkDiff('', { baseline: { before, after: before } })).toEqual([]);
  });

  it('change-safety-gates: Spec requirement removed', () => {
    const p = 'openspec/specs/core-verification/spec.md';
    expect(rules(diff(p, [], ['### Requirement: Numbers are matched whole']))).toEqual(['spec-requirement-removed']);
    expect(rules(diff(p, [], ['#### Scenario: Partial number']))).toEqual(['spec-requirement-removed']);
    expect(rules(diff(p, ['### Requirement: Numbers are matched whole'], ['### Requirement: Numbers are matched whole']))).toEqual([]);
    expect(rules(diff(p, ['### Requirement: New one', 'The system SHALL x.'], ['old body text']))).toEqual([]);
    expect(rules(diff('openspec/changes/x/specs/a/spec.md', [], ['### Requirement: y']))).toEqual([]);
  });

  it('change-safety-gates: Secret file without added text', () => {
    const v = checkDiff('', { changedFiles: ['.env.local', 'docs/a.md', 'keys/server.pem'] }) as { rule: string; file: string }[];
    expect(v.map((x) => x.file)).toEqual(['.env.local', 'keys/server.pem']);
    expect(checkDiff('', { changedFiles: ['package-lock.json', '.env.example'] })).toEqual([]);
  });
});

describe('change-safety-gates: changelog and spec requirement', () => {
  const run = (changedFiles: string[]) => (checkDiff('', { changedFiles }) as { rule: string }[]).map((v) => v.rule);
  const SRC = 'packages/rendercheck/src/core/text.ts';
  const LOG = 'packages/rendercheck/CHANGELOG.md';

  it('change-safety-gates: Source changed without changelog', () => {
    expect(run([SRC, 'openspec/changes/x/proposal.md'])).toEqual(['no-changelog']);
    expect(run([SRC, 'openspec/specs/core-verification/spec.md'])).toEqual(['no-changelog']);
    expect(checkDiff('', { changedFiles: [SRC, 'openspec/changes/x/proposal.md'], allow: new Set(['no-changelog']) })).toEqual([]);
  });

  it('change-safety-gates: Source changed without spec', () => {
    expect(run([SRC, LOG])).toEqual(['no-spec-change']);
    expect(run([SRC])).toEqual(['no-changelog', 'no-spec-change']);
    expect(checkDiff('', { changedFiles: [SRC, LOG], allow: new Set(['no-spec-change']) })).toEqual([]);
  });

  it('change-safety-gates: Complete change passes', () => {
    expect(run([SRC, LOG, 'openspec/changes/x/specs/a/spec.md'])).toEqual([]);
    expect(run([SRC, 'packages/rendercheck/src/provenance/limits.ts', LOG, 'openspec/specs/a/spec.md'])).toEqual([]);
  });

  it('change-safety-gates: Tests and other paths are exempt', () => {
    expect(run(['packages/rendercheck/__tests__/a.spec.ts'])).toEqual([]);
    expect(run(['packages/rendercheck/src/core/text.spec.ts', 'packages/rendercheck/src/__tests__/x.ts'])).toEqual([]);
    expect(run(['pages/Home.tsx', 'docs/release-notes/rendercheck-v0.10.1.md', 'packages/rendercheck/package.json', 'packages/rendercheck/src/core/AGENTS.md'])).toEqual([]);
    expect(run(['packages/rendercheckx/src/a.ts', 'packages/rendercheck/scripts/api-surface.mjs', 'packages/rendercheck/examples/playwright/a.ts'])).toEqual([]);
  });
});

describe('change-safety-gates: more leakage shapes', () => {
  const f = 'docs/a.md';
  it('catches provider keys, JWTs, credentials in URLs and env-style assignments', () => {
    const jwt = piece('ey', 'J', 'a'.repeat(12), '.ey', 'J', 'b'.repeat(12), '.', 'c'.repeat(12));
    for (const line of [piece('AI', 'za', 'x'.repeat(35)), piece('sk', '_live_', 'q'.repeat(20)), jwt, 'https://user:hunter22@host.example/x', piece('NPM_TO', 'KEN=', 'abcdEFGH1234ijkl5678')]) {
      expect(rules(diff(f, [line])), line).toContain('no-secrets');
    }
    expect(rules(diff(f, ['NPM_TOKEN=${{ secrets.X }}', 'API_TOKEN=$TOKEN', 'https://host.example/path', 'SECRET=<your value>']))).toEqual([]);
  });

  it('catches the scratch-path form that encodes a user name, and ignores ssh remotes', () => {
    expect(rules(diff(f, ['/private/tmp/claude-501/-Users-alice-proj/x']))).toEqual(['no-local-paths']);
    expect(rules(diff(f, ['git clone git@github.com:owner/repo.git', 'pkg@1.2.3']))).toEqual([]);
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

// Secret-shaped samples are assembled from pieces so no scanner flags this file.
const piece = (...parts: string[]) => parts.join('');
const GH = piece('gh', 'p_', 'a'.repeat(36));
const NPM = piece('npm', '_', 'b'.repeat(36));
const AWS = piece('AK', 'IA', 'C'.repeat(16));
const SLACK = piece('xo', 'xb-', '1234567890-abcdef');
const KEY = piece('-----BEGIN ', 'RSA PRIVATE', ' KEY-----');

describe('change-safety-gates: leakage rules', () => {
  const file = 'packages/rendercheck/src/a.ts';

  it('change-safety-gates: Token added', () => {
    for (const line of [`const t = '${GH}';`, `token ${NPM}`, `id ${AWS}`, `hook ${SLACK}`, KEY, `apiKey = "${'Ab1'.repeat(8)}"`, `PASSWORD: '${'x9'.repeat(12)}'`]) {
      expect(rules(diff(file, [line])), line).toEqual(['no-secrets']);
    }
    expect(rules(diff(file, ["const apiKey = 'short';", 'const token = getToken();']))).toEqual([]);
    expect(rules(diff(file, [`const t = '${GH}';`]), ['no-secrets'])).toEqual([]);
    expect(rules(diff(file, [], [`const t = '${GH}';`]))).toEqual([]);
  });

  it('change-safety-gates: Secret file added', () => {
    for (const p of ['.env', '.env.local', 'config/server.pem', 'a/b/id_rsa', 'deploy.key', '.npmrc', '.git-credentials', 'x.p12']) {
      expect(rules(diff(p, ['x=1'])), p).toEqual(['no-secret-files']);
    }
    for (const p of ['.env.example', 'src/environment.ts', 'docs/keyboard.md', 'pages/keys.tsx']) {
      expect(rules(diff(p, ['x=1'])), p).toEqual([]);
    }
  });

  it('change-safety-gates: Local path added', () => {
    expect(rules(diff('docs/a.md', ['see /Users/alice/project/file']))).toEqual(['no-local-paths']);
    expect(rules(diff('docs/a.md', ['see /home/bob/code']))).toEqual(['no-local-paths']);
    expect(rules(diff('docs/a.md', ['see C:\\Users\\carol\\x']))).toEqual(['no-local-paths']);
    for (const ok of ['/Users/runner/work', '/Users/you/project', '/home/user/x', '/Users/<name>/x', 'use /home directory', '/home/runner/work']) {
      expect(rules(diff('docs/a.md', [ok])), ok).toEqual([]);
    }
  });

  it('change-safety-gates: Personal email added', () => {
    expect(rules(diff('docs/a.md', ['mail someone@gmail.com']))).toEqual(['no-personal-email']);
    expect(rules(diff('docs/a.md', ['mail dev@company.io']))).toEqual(['no-personal-email']);
    for (const ok of ['1234+name@users.noreply.github.com', 'noreply@anthropic.com', 'me@example.com', 'a@b.example.org', 'npm i @scope/pkg', 'user@host']) {
      expect(rules(diff('docs/a.md', [ok])), ok).toEqual([]);
    }
  });

  it('accepts only the exact GitHub noreply hosts', () => {
    expect(rules(diff('docs/a.md', ['a@evilnoreply.github.com']))).toEqual(['no-personal-email']);
    expect(rules(diff('docs/a.md', ['1+a@users.noreply.github.com']))).toEqual([]);
  });

  it('skips lockfiles, exempts only the rule tests, and reports each rule once per file', () => {
    expect(rules(diff('src/test/diffGuards.spec.ts', ['see /Users/alice/x and a@gmail.com']))).toEqual([]);
    expect(rules(diff('src/test/other.spec.ts', ['see /Users/alice/x']))).toEqual(['no-local-paths']);
    expect(rules(diff('package-lock.json', [`"integrity": "${GH}"`]))).toEqual([]);
    expect(rules(diff(file, [`a ${GH}`, `b ${NPM}`]))).toEqual(['no-secrets']);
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
      'vite.config.ts',
      'eslint.config.mjs',
      'src/test/agentsFile.spec.ts',
      'packages/rendercheck/__tests__/core-wording.spec.ts',
      'src/test/workflowSafety.spec.ts',
      'src/test/prDescription.spec.ts',
      '.github/pull_request_template.md',
      '.claude/settings.json',
      '.claude/hooks/lib.mjs',
      'src/test/claudeHooks.spec.ts',
      'scripts/check-pr-description.mjs',
      'packages/rendercheck/src/core/CLAUDE.md',
      '.github/copilot-instructions.md',
      'packages/rendercheck/api.baseline.json',
      'packages/rendercheck/scripts/api-surface.mjs',
      'AGENTS.md',
      'packages/rendercheck/src/provenance/AGENTS.md',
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
