/**
 * Tasks 4.1, 4.2 and 4.5 of the add-provenance-diff change, through a real child process (tsx from
 * the monorepo root, or the built CLI), like cli-provenance.spec.ts. Covers the argument rules, the
 * output streams, the usage record and the help text. Titles follow `<capability>: <Scenario name>`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { NOTICE, PROHIBITED_USES } from '../src/provenance/report';
import { readUsage, usageFile, type UsageEvent } from '../src/cli/usage';
import { bannedIn } from './provenance/helpers/wording';
import { pair } from './provenance/helpers/cli';

const root = path.join(__dirname, '..');
const entry = path.join(root, 'src', 'cli', 'index.ts');
const tsx = path.join(root, '..', '..', 'node_modules', '.bin', 'tsx');
const built = path.join(root, 'dist', 'cli', 'index.js');
const command: [string, string] = fs.existsSync(tsx) ? [tsx, entry] : [process.execPath, built];
if (!fs.existsSync(command[1])) throw new Error('cli-diff.spec needs tsx (monorepo install) or a build (npm run build)');

interface Run {
  status: number | null;
  stdout: string;
  stderr: string;
}
function run(args: string[], env: Record<string, string | undefined> = {}, cwd?: string): Run {
  const e: Record<string, string | undefined> = { ...process.env, RENDERCHECK_NO_USAGE_LOG: '1', ...env };
  for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k];
  const r = spawnSync(command[0], [command[1], ...args], { encoding: 'utf8', env: e, timeout: 60_000, cwd });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

let dir: string;
const lost = pair('claim-removed');
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-cli-diff-'));
  fs.writeFileSync(path.join(dir, 'a.png'), lost.original);
  fs.writeFileSync(path.join(dir, 'b.png'), lost.processed);
  // the spec's usage scenario: a file named secret-name.png whose chunk holds "private note"
  const withNote = Buffer.from(lost.original);
  fs.writeFileSync(path.join(dir, 'secret-name.png'), Buffer.concat([withNote, Buffer.from('private note')]));
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
const a = () => path.join(dir, 'a.png');
const b = () => path.join(dir, 'b.png');

describe('spawned: argument rules', () => {
  it('provenance-cli: Diff with one path', () => {
    const r = run(['provenance', 'diff', a()]);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Usage: rendercheck provenance diff <original> <processed>');
    expect(r.stdout).toBe('');
  });

  it('provenance-cli: Diff with three paths', () => {
    const r = run(['provenance', 'diff', a(), b(), a()]);
    expect(r.status).toBe(2);
    expect(r.stdout).toBe('');
  });

  it('provenance-cli: Lone diff is a file name', () => {
    fs.mkdirSync(path.join(dir, 'lone'));
    fs.copyFileSync(a(), path.join(dir, 'lone', 'diff'));
    const r = run(['provenance', 'diff'], {}, path.join(dir, 'lone'));
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('outcome: ai_claim_in_metadata');
    expect(r.stdout).not.toContain('headline:');
  });

  it('provenance-cli: File and directory', () => {
    const r = run(['provenance', 'diff', dir, b()]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/directory/);
    expect(r.stdout).toBe('');
  });

  it('provenance-cli: No file', () => {
    expect(run(['provenance']).status).toBe(2);
  });

  it('provenance-cli: Two files', () => {
    // two words that are not `diff` stay a usage error
    const r = run(['provenance', a(), b()]);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Usage: rendercheck provenance <file>');
  });

  it('./diff is a file name even with more words after the command word', () => {
    // a first word of ./diff is not the word diff
    const r = run(['provenance', './diff', a()], {}, dir);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Usage: rendercheck provenance <file>');
  });
});

describe('spawned: output', () => {
  it('provenance-cli: Diff of two files', () => {
    const r = run(['provenance', 'diff', a(), b()]);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/^headline: lost\n/);
    expect(r.stderr.trim()).toBe('Exit code 0 means a report was produced, not that the image passed any check.');
  });

  it('provenance-cli: Text output', () => {
    const r = run(['provenance', 'diff', a(), b()]);
    expect(r.stdout).toContain('headline: lost');
    expect(r.stdout).toContain('conclusive: false');
    expect(r.stdout).toContain(NOTICE);
    expect(r.stdout).toContain(PROHIBITED_USES);
  });

  it('provenance-cli: JSON output', () => {
    const r = run(['provenance', 'diff', a(), b(), '--json']);
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout).report_type).toBe('provenance_comparison');
    expect(r.stderr).toBe('');
  });

  it('provenance-cli: Unusable copy', () => {
    fs.writeFileSync(path.join(dir, 'empty.png'), '');
    const r = run(['provenance', 'diff', a(), path.join(dir, 'empty.png'), '--json']);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/processed/);
    expect(r.stdout).toBe('');
  });

  it('provenance-cli: Diff with a missing file', () => {
    const r = run(['provenance', 'diff', a(), path.join(dir, 'nope.png')]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/ENOENT|cannot read/);
    expect(r.stdout).toBe('');
  });
});

describe('usage record', () => {
  const env = (name: string) => ({ RENDERCHECK_NO_USAGE_LOG: undefined, RENDERCHECK_USAGE_FILE: path.join(dir, name) });

  it('provenance-cli: Diff record contents', () => {
    const usage = path.join(dir, 'u-diff.jsonl');
    const secret = path.join(dir, 'secret-name.png');
    expect(run(['provenance', 'diff', secret, b()], env('u-diff.jsonl')).status).toBe(0);
    // a folder run, on directories whose files carry a secret name
    const o = path.join(dir, 'fo');
    const p = path.join(dir, 'fp');
    fs.mkdirSync(o);
    fs.mkdirSync(p);
    fs.copyFileSync(secret, path.join(o, 'secret-name.png'));
    fs.copyFileSync(b(), path.join(p, 'secret-name.png'));
    expect(run(['provenance', 'diff', o, p], env('u-diff.jsonl')).status).toBe(0);
    const raw = fs.readFileSync(usage, 'utf8');
    expect(raw).not.toContain('secret-name');
    expect(raw).not.toContain('private note');
    expect(raw).not.toContain(dir);
    const rows = raw.trim().split('\n').map((l) => JSON.parse(l));
    expect(rows).toHaveLength(2);
    expect(Object.keys(rows[0]).sort()).toEqual(['headline', 'ms', 'surface', 't', 'tool']);
    expect(rows[0]).toMatchObject({ surface: 'cli', tool: 'provenance_diff', headline: 'lost' });
    expect(Object.keys(rows[1]).sort()).toEqual(['ms', 'pairs', 'surface', 't', 'tool']);
    expect(rows[1]).toMatchObject({ surface: 'cli', tool: 'provenance_diff', pairs: 1 });
  });

  it('provenance-cli: No record on failure', () => {
    const usage = path.join(dir, 'u-fail.jsonl');
    expect(run(['provenance', 'diff', a(), path.join(dir, 'nope.png')], env('u-fail.jsonl')).status).toBe(2);
    expect(run(['provenance', 'diff', a()], env('u-fail.jsonl')).status).toBe(2);
    expect(fs.existsSync(usage)).toBe(false);
    run(['provenance', 'diff', a(), b()], env('u-fail.jsonl'));
    const s = run(['stats', '--json'], env('u-fail.jsonl'));
    expect(JSON.parse(s.stdout).byTool.provenance_diff).toBe(1);
  });

  it('UsageEvent accepts the optional headline and pairs, and reads them back', () => {
    const ev: UsageEvent = { t: 'x', surface: 'cli', tool: 'provenance_diff', headline: 'survived', pairs: 3, ms: 1 };
    const old = process.env.RENDERCHECK_USAGE_FILE;
    process.env.RENDERCHECK_USAGE_FILE = path.join(dir, 'u-type.jsonl');
    try {
      fs.writeFileSync(usageFile(), JSON.stringify(ev) + '\n');
      expect(readUsage()[0]).toEqual(ev);
    } finally {
      if (old === undefined) delete process.env.RENDERCHECK_USAGE_FILE;
      else process.env.RENDERCHECK_USAGE_FILE = old;
    }
  });
});

describe('help text', () => {
  it('provenance-cli: Help lists diff', () => {
    const r = run(['--help']);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('provenance diff');
    expect(r.stdout).toContain('--fail-on lost');
    expect(r.stdout).toContain('--fail-on changed');
    expect(r.stdout).toMatch(/folder/i);
    expect(r.stdout).toMatch(/exit 0 means a report was produced/i);
    // the existing lines stay
    expect(r.stdout).toMatch(/--fail-on ai-claim\s+provenance:/);
    expect(r.stdout).toMatch(/rendercheck provenance <file>/);
  });

  it('provenance-comparison: All fixed texts', () => {
    const r = run(['--help']);
    expect(bannedIn(r.stdout)).toEqual([]);
  });
});

describe('provenance diff with no files', () => {
  it('prints the diff usage and exits 2 when no file named diff exists', () => {
    const r = run(['provenance', 'diff'], {}, dir);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Usage: rendercheck provenance diff <original> <processed>');
    expect(r.stderr).not.toContain('ENOENT');
  });
  it('still reads a file that is really named diff', () => {
    fs.writeFileSync(path.join(dir, 'diff'), lost.original);
    try {
      const r = run(['provenance', 'diff', '--json'], {}, dir);
      expect(r.status).toBe(0);
      expect(r.stdout).toContain('"outcome"');
    } finally {
      fs.rmSync(path.join(dir, 'diff'));
    }
  });
});
