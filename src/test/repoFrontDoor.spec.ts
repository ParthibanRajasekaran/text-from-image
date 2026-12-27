/**
 * The repository front door (README, CONTRIBUTING, ROADMAP, GOVERNANCE, docs index) as the capability
 * repo-contributor-experience describes it. Test titles are "<capability>: <Scenario name>".
 */
import { describe, expect, it } from 'vitest';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(__dirname, '..', '..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
const exists = (rel: string) => fs.existsSync(path.join(root, rel));
const CAP = 'repo-contributor-experience';
const FRONT_DOOR = ['README.md', 'CONTRIBUTING.md', 'ROADMAP.md', 'GOVERNANCE.md', 'docs/README.md'];

/** Status reports removed by the change polish-repo-for-contributors. */
const REMOVED = [
  'IMPLEMENTATION_SUMMARY',
  'STAFF_ENGINEER_IMPLEMENTATION',
  'VERIFICATION_RESULTS',
  'a11y-fix-summary',
  'a11y-audit-findings',
  'deprecation-report',
  'FEATURE_FLAGS_ANALYSIS',
  'roadmap-issues',
  'create-roadmap-issues',
];

function relativeLinks(markdown: string): string[] {
  const links = [...markdown.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
  return links
    .filter((l) => !/^(https?:|mailto:|#)/.test(l))
    .map((l) => l.split('#')[0])
    .filter(Boolean);
}

function section(markdown: string, title: string): string {
  const lines = markdown.split('\n');
  const start = lines.findIndex((l) => new RegExp(`^##+\\s+${title}\\b`, 'i').test(l));
  if (start < 0) return '';
  const depth = lines[start].match(/^#+/)![0].length;
  const out: string[] = [];
  for (const l of lines.slice(start + 1)) {
    const m = l.match(/^(#+)\s/);
    if (m && m[1].length <= depth) break;
    out.push(l);
  }
  return out.join('\n');
}

/** The change folder while it is open, the archived copy afterwards. */
function changeFile(file: string): string {
  const changes = path.join(root, 'openspec', 'changes');
  const open = path.join(changes, 'polish-repo-for-contributors', file);
  if (fs.existsSync(open)) return fs.readFileSync(open, 'utf8');
  const archive = path.join(changes, 'archive');
  const dir = fs.existsSync(archive) ? fs.readdirSync(archive).sort().filter((d) => d.endsWith('-polish-repo-for-contributors')).pop() : undefined;
  if (!dir) throw new Error('change polish-repo-for-contributors not found');
  return fs.readFileSync(path.join(archive, dir, file), 'utf8');
}

describe(`${CAP}: README`, () => {
  const readme = () => read('README.md');

  it('repo-contributor-experience: README length', () => {
    expect(readme().split('\n').length).toBeLessThanOrEqual(150);
  });

  it('repo-contributor-experience: README first screen', () => {
    const head = readme().split('\n').slice(0, 30).join('\n');
    expect(head).toContain('npm install');
    expect((head.match(/^```/gm) ?? []).length).toBeGreaterThanOrEqual(4);
  });

  it('repo-contributor-experience: README links resolve', () => {
    for (const link of relativeLinks(readme())) expect(exists(link.replace(/^\.\//, '')), link).toBe(true);
  });

  it('repo-contributor-experience: README leaves out stale sections', () => {
    const text = readme();
    expect(text).not.toMatch(/deploy/i);
    expect(text).not.toMatch(/bundle (size|analy)/i);
    expect(text).not.toMatch(/⭐|give it a star/i);
    expect(text).not.toMatch(/AI agents should|How AI agents/i);
    expect(text).not.toMatch(/shields\.io\/badge\/(React|TypeScript|Vite)/i);
  });
});

describe(`${CAP}: docs`, () => {
  const docsFiles = () => fs.readdirSync(path.join(root, 'docs')).filter((f) => f.endsWith('.md') && f !== 'README.md');

  it('repo-contributor-experience: Status reports removed', () => {
    const names = fs.readdirSync(path.join(root, 'docs')).map((f) => f.replace(/\.md$/, ''));
    for (const r of REMOVED) expect(names, r).not.toContain(r);
    expect(names).not.toContain('tests');
  });

  it('repo-contributor-experience: Docs index complete', () => {
    const index = read('docs/README.md');
    for (const f of docsFiles()) expect(index, f).toContain(f);
    for (const link of relativeLinks(index)) expect(exists(path.join('docs', link)), link).toBe(true);
  });

  it('repo-contributor-experience: No links to removed documents', () => {
    const files = execSync('git ls-files', { cwd: root, encoding: 'utf8' })
      .split('\n')
      .filter((f) => f && !f.startsWith('openspec/') && !f.startsWith('src/test/repoFrontDoor') && /\.(md|mjs|cjs|js|ts|tsx|json|yml|yaml|sh|html|txt)$/.test(f) && exists(f));
    const hits: string[] = [];
    for (const f of files) {
      const text = read(f);
      for (const r of REMOVED) if (text.includes(r)) hits.push(`${f}: ${r}`);
    }
    expect(hits).toEqual([]);
  });
});

describe(`${CAP}: roadmap`, () => {
  const roadmap = () => read('ROADMAP.md');

  it('repo-contributor-experience: Roadmap sections', () => {
    const text = roadmap();
    for (const s of ['Now', 'Next', 'Later', 'Not planned']) expect(text, s).toMatch(new RegExp(`^## ${s}\\s*$`, 'm'));
  });

  it('repo-contributor-experience: Roadmap items are linked', () => {
    for (const s of ['Now', 'Next', 'Later']) {
      const items = section(roadmap(), s).split('\n').filter((l) => /^- /.test(l));
      expect(items.length, `${s} has items`).toBeGreaterThan(0);
      for (const item of items) expect(item, item).toMatch(/\]\((https:\/\/github\.com\/ParthibanRajasekaran\/rendercheck\/issues\/\d+|[^)]*openspec\/[^)]*)\)/);
    }
  });

  it('repo-contributor-experience: Roadmap has no dates or demand claims', () => {
    const text = roadmap().replace(/\]\([^)]*\)/g, ']');
    expect(text).not.toMatch(/\b(20\d\d|Q[1-4])\b/);
    expect(text).not.toMatch(/\b(January|February|March|April|June|July|August|September|October|November|December)\b/);
    expect(text).not.toMatch(/\bcustomers?\b|users demand|\badoption\b/i);
  });

  it('repo-contributor-experience: Roadmap keeps the provenance boundaries', () => {
    const text = section(roadmap(), 'Not planned');
    expect(text).toMatch(/classifier/i);
    expect(text).toMatch(/screenshot/i);
    expect(text).toMatch(/network/i);
  });
});

describe(`${CAP}: governance`, () => {
  it('repo-contributor-experience: Governance sections', () => {
    const text = read('GOVERNANCE.md');
    for (const s of ['Maintainers', 'Decisions', 'Becoming a maintainer', 'Conflicts', 'Scope']) expect(text, s).toMatch(new RegExp(`^##+ ${s}\\s*$`, 'm'));
  });

  it('repo-contributor-experience: Governance names real people only', () => {
    const handles = [...section(read('GOVERNANCE.md'), 'Maintainers').matchAll(/@([A-Za-z0-9-]+)/g)].map((m) => m[1]);
    expect(handles.length).toBeGreaterThan(0);
    const owners = read('.github/CODEOWNERS');
    for (const h of handles) expect(owners, h).toContain(`@${h}`);
  });
});

describe(`${CAP}: contributing`, () => {
  const text = () => read('CONTRIBUTING.md');

  it('repo-contributor-experience: First pull request section', () => {
    const t = text();
    const first = t.search(/^##+ Your first pull request in 15 minutes\s*$/m);
    const standards = t.search(/^##+ Code Standards/m);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(standards);
  });

  it('repo-contributor-experience: Contributing commands exist', () => {
    const body = section(text(), 'Your first pull request in 15 minutes');
    const scripts = {
      ...JSON.parse(read('package.json')).scripts,
      ...JSON.parse(read('packages/rendercheck/package.json')).scripts,
    };
    const used = [...body.matchAll(/npm (?:run )?([a-z][\w:.-]*)/g)].map((m) => m[1]);
    const builtin = new Set(['install', 'ci', 'test', 'start', 'run', 'i']);
    for (const name of used) expect(builtin.has(name) || name in scripts, name).toBe(true);
    expect(used.length).toBeGreaterThan(0);
  });

  it('repo-contributor-experience: Contributing links resolve', () => {
    for (const link of relativeLinks(text())) expect(exists(link.replace(/^\.\//, '')), link).toBe(true);
  });
});

describe(`${CAP}: change record`, () => {
  it('repo-contributor-experience: Starter issue count and fields', () => {
    const body = section(changeFile('design.md'), 'Starter issues \\(to be filed only after approval\\)');
    const entries = body.split('\n').filter((l) => /^\d+\. \*\*/.test(l));
    expect(entries.length).toBeGreaterThanOrEqual(8);
    expect(entries.length).toBeLessThanOrEqual(10);
    for (const e of entries) {
      expect(e, e).toMatch(/Files?:/);
      expect(e, e).toMatch(/Acceptance/);
      expect(e, e).toMatch(/Size: (small|medium|large)/);
    }
  });

  it('repo-contributor-experience: Starter issues filed only after approval', () => {
    const tasks = changeFile('tasks.md');
    expect(tasks).toMatch(/5\.3 After approval only/);
    expect(tasks).toMatch(/5\.2 .*Do not file anything yet/);
  });

  it('repo-contributor-experience: Settings checklist present', () => {
    const body = section(changeFile('design.md'), 'Repository settings checklist');
    for (const word of ['Topics', 'Discussions', 'Private vulnerability reporting', 'Licence', 'labels'.replace('l', 'L')]) expect(body, word).toContain(word);
  });
});

describe(`${CAP}: copy rules`, () => {
  it('repo-contributor-experience: No em dashes in front door files', () => {
    for (const f of FRONT_DOOR) expect(read(f), f).not.toContain('—');
  });

  it('repo-contributor-experience: No unbacked adoption claims', () => {
    for (const f of FRONT_DOOR) expect(read(f), f).not.toMatch(/testimonial|trusted by|\bour customers\b|\d[\d,]*\+?\s*(downloads|users|installs|stars)/i);
  });

  it('repo-contributor-experience: Copy check passes', () => {
    expect(() => execSync('npm run check:copy', { cwd: root, stdio: 'pipe' })).not.toThrow();
  });
});
