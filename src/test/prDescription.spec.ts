import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ES module without types
import { checkPullRequest, declaredScopes, impliedScopes, summarise } from '../../scripts/guards/pr-rules.mjs';

const body = (what: string, ticked: string[]) =>
  [
    '## What and why',
    '<!-- Say what changes. -->',
    what,
    '',
    '## Scope',
    ...[
      'SDK behaviour (packages/rendercheck/src, not provenance)',
      'Provenance reader (packages/rendercheck/src/provenance)',
      'Site or playground (pages, components, src)',
      'Docs or OpenSpec',
      'CI, scripts or repository settings',
      'Release or dependencies (versions, package files, release notes)',
    ].map((t) => `- [${ticked.some((k) => t.startsWith(k)) ? 'x' : ' '}] ${t}`),
    '',
    '## How it was checked',
    '- [x] npm test',
  ].join('\n');
const rules = (b: string, files: string[], author = 'someone', allow: string[] = []) =>
  (checkPullRequest({ body: b, files, author, allow: new Set(allow) }) as { rule: string }[]).map((v) => v.rule);
const GOOD = 'Stops the matcher reading a piece of a longer number as a match.';

describe('change-safety-gates: pull request scope', () => {
  it('change-safety-gates: Empty description', () => {
    expect(rules(body('', ['SDK']), ['packages/rendercheck/src/core/text.ts'])).toEqual(['pr-description']);
    expect(rules(body('too short', ['SDK']), ['packages/rendercheck/src/core/text.ts'])).toEqual(['pr-description']);
    expect(rules('', ['pages/Home.tsx'])).toContain('pr-description');
    // nested or unclosed comment markers cannot pass as text
    expect(rules(body('<!-<!-- x -->- padding padding padding', ['SDK']), ['packages/rendercheck/src/core/text.ts'])).toEqual(['pr-description']);
    expect(rules(body('<!-- padding padding padding padding --!>', ['SDK']), ['packages/rendercheck/src/core/text.ts'])).toEqual(['pr-description']);
    expect(rules(body('<!-- never closed, and long enough to count as text', ['SDK']), ['packages/rendercheck/src/core/text.ts'])).toEqual(['pr-description']);
    expect(rules(body('', ['SDK']), ['pages/Home.tsx'], 'me', ['pr-description'])).not.toContain('pr-description');
  });

  it('change-safety-gates: No scope ticked', () => {
    expect(rules(body(GOOD, []), ['pages/Home.tsx'])).toEqual(['pr-scope']);
    expect(rules(body(GOOD, []), ['pages/Home.tsx'], 'me', ['pr-scope'])).toEqual([]);
    // tests imply no scope, yet a scope must still be declared
    expect(rules(body(GOOD, []), ['packages/rendercheck/__tests__/a.spec.ts'])).toEqual(['pr-scope']);
  });

  it('change-safety-gates: Scope misses the files', () => {
    const v = checkPullRequest({ body: body(GOOD, ['Docs']), files: ['packages/rendercheck/src/core/text.ts'], author: 'a', allow: new Set() }) as { rule: string; message: string }[];
    expect(v.map((x) => x.rule)).toEqual(['pr-scope']);
    expect(v[0].message).toContain('SDK behaviour');
    expect(rules(body(GOOD, ['Provenance']), ['packages/rendercheck/src/provenance/xmp.ts'])).toEqual([]);
    expect(rules(body(GOOD, ['SDK']), ['packages/rendercheck/src/provenance/xmp.ts'])).toEqual(['pr-scope']);
    expect(rules(body(GOOD, ['CI']), ['.github/workflows/quality.yml', 'scripts/check-claims.mjs', 'AGENTS.md'])).toEqual([]);
    expect(rules(body(GOOD, ['Release']), ['packages/rendercheck/package.json', 'docs/release-notes/rendercheck-v0.10.1.md'])).toEqual([]);
    expect(rules(body(GOOD, ['Docs']), ['openspec/changes/x/proposal.md', 'README.md', 'packages/rendercheck/README.md'])).toEqual([]);
  });

  it('change-safety-gates: Extra scope is allowed', () => {
    expect(rules(body(GOOD, ['Docs', 'CI']), ['docs/a.md'])).toEqual([]);
    expect(rules(body(GOOD, ['SDK', 'Provenance', 'Site', 'Docs', 'CI', 'Release']), ['docs/a.md'])).toEqual([]);
  });

  it('change-safety-gates: Tests imply no scope', () => {
    expect(rules(body(GOOD, ['Site']), ['packages/rendercheck/__tests__/a.spec.ts', 'pages/Home.tsx', 'src/test/a.spec.ts'])).toEqual([]);
    expect(impliedScopes(['packages/rendercheck/__tests__/a.spec.ts', 'src/test/x.spec.ts', 'components/A.spec.tsx'])).toEqual([]);
  });

  it('change-safety-gates: Dependency bot is exempt', () => {
    expect(rules('Bumps vite from 6.0.0 to 6.0.1', ['package.json', 'package-lock.json'], 'dependabot[bot]')).toEqual([]);
    expect(rules('Bumps vite from 6.0.0 to 6.0.1', ['package.json'], 'dependabot-preview[bot]')).not.toEqual([]);
  });

  it('change-safety-gates: Summary written', () => {
    const text = summarise({ declared: declaredScopes(body(GOOD, ['Docs', 'CI'])), implied: impliedScopes(['docs/a.md', 'pages/Home.tsx']) });
    expect(text).toContain('Declared: docs, ci');
    expect(text).toContain('Implied by the files: site, docs');
    expect(declaredScopes('- [X] SDK behaviour\n- [ ] Docs or OpenSpec')).toEqual(['sdk']);
    expect(declaredScopes('* [x] Site or playground')).toEqual([]);
    expect(declaredScopes('- [x] Not really Docs or OpenSpec')).toEqual([]);
  });

  it('the pull request template lists every scope the rules know', () => {
    const template = readFileSync('.github/pull_request_template.md', 'utf8');
    const ticked = declaredScopes(template.replace(/- \[ \]/g, '- [x]'));
    expect(ticked.sort()).toEqual(['ci', 'docs', 'provenance', 'release', 'sdk', 'site']);
    expect(template).toContain('## What and why');
    expect(declaredScopes(template)).toEqual([]);
  });
});
