/**
 * Tasks 4.1 to 4.3 of the add-provenance-diff change: the diff command on two files, in this
 * process. The spawned-process checks live in cli-diff.spec.ts. Titles follow `<capability>: <Scenario name>`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { NOTICE, PROHIBITED_USES } from '../../src/provenance/report';
import { bannedIn } from './helpers/wording';
import { HEADLINE_PAIRS, inproc, tmpDir, writePair, type HeadlineName } from './helpers/cli';
import { pairFixtures } from './builders/pairs';

let dir: string;
const paths: Record<string, { a: string; b: string }> = {};
const emptyFile = () => path.join(dir, 'empty.png');
beforeAll(() => {
  process.env.RENDERCHECK_NO_USAGE_LOG = '1';
  dir = tmpDir('rc-diff-single-');
  for (const p of pairFixtures()) paths[p.name] = writePair(dir, p.name);
  fs.writeFileSync(emptyFile(), '');
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
const P = (headline: HeadlineName) => paths[HEADLINE_PAIRS[headline]];
const diff = (headline: HeadlineName, ...extra: string[]) => inproc(['provenance', 'diff', P(headline).a, P(headline).b, ...extra]);
const HEADLINES = Object.keys(HEADLINE_PAIRS) as HeadlineName[];

describe('argument handling', () => {
  it('provenance-cli: Diff with one path', () => {
    const r = inproc(['provenance', 'diff', paths['same-claim'].a]);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Usage: rendercheck provenance diff <original> <processed>');
    expect(r.stdout).toBe('');
  });

  it('provenance-cli: Diff with three paths', () => {
    const r = inproc(['provenance', 'diff', paths['same-claim'].a, paths['same-claim'].b, paths['claim-removed'].b]);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Usage: rendercheck provenance diff <original> <processed>');
    expect(r.stdout).toBe('');
  });

  it('wrong arguments read no file: a missing path is never reported', () => {
    const missing = path.join(dir, 'nope', 'x.png');
    const one = inproc(['provenance', 'diff', missing]);
    expect(one.status).toBe(2);
    expect(one.stderr).not.toMatch(/ENOENT|cannot read/);
    const three = inproc(['provenance', 'diff', missing, missing, missing]);
    expect(three.status).toBe(2);
    expect(three.stderr).not.toMatch(/ENOENT|cannot read/);
    const gate = inproc(['provenance', 'diff', missing, missing, '--fail-on', 'ai-claim']);
    expect(gate.status).toBe(2);
    expect(gate.stderr).not.toMatch(/ENOENT|cannot read/);
  });

  it('provenance-cli: File and directory', () => {
    const sub = path.join(dir, 'a-directory');
    fs.mkdirSync(sub);
    for (const args of [[sub, paths['same-claim'].b], [paths['same-claim'].a, sub], [sub, path.join(dir, 'missing-dir')]]) {
      const r = inproc(['provenance', 'diff', ...args]);
      expect(r.status).toBe(2);
      expect(r.stderr).toMatch(/directory/);
      expect(r.stdout).toBe('');
      expect(r.stderr).not.toMatch(/ENOENT|cannot read/); // nothing was opened
    }
  });

  it('a single-file check still rejects a second word and a diff-only gate value', () => {
    expect(inproc(['provenance', paths['same-claim'].a, paths['same-claim'].b]).status).toBe(2);
    const r = inproc(['provenance', paths['same-claim'].a, '--fail-on', 'lost']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('ai-claim');
  });
});

describe('one pair: output and exit codes', () => {
  it('provenance-cli: Diff of two files', () => {
    const r = inproc(['provenance', 'diff', paths['claim-removed'].a, paths['claim-removed'].b]);
    expect(r.stdout).toContain('headline: lost');
    expect(r.status).toBe(0);
  });

  it('provenance-cli: Text output', () => {
    const r = diff('lost');
    const lines = r.stdout.split('\n');
    expect(lines[0]).toBe('headline: lost');
    expect(lines.some((l) => l.startsWith('summary: '))).toBe(true);
    expect(r.stdout).toMatch(/\n {2}- lost: type xmp, ai claim, strength unsigned, kind generated \(original only\)/);
    expect(r.stdout).toContain(`notice: ${NOTICE}`);
    expect(r.stdout).toContain(`prohibited uses: ${PROHIBITED_USES}`);
    expect(r.stdout).toContain('conclusive: false');
  });

  it('provenance-cli: JSON output', () => {
    const r = diff('changed', '--json');
    const o = JSON.parse(r.stdout);
    expect(o.report_type).toBe('provenance_comparison');
    expect(o.headline).toBe('changed');
    expect(r.stdout.trim().startsWith('{') && r.stdout.trim().endsWith('}')).toBe(true);
    expect(r.stdout.trim().split('\n').length).toBeGreaterThan(1);
    expect(r.stderr).toBe('');
  });

  it('provenance-cli: Lost still exits zero', () => {
    const r = diff('lost');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('headline: lost');
  });

  it('provenance-cli: Unusable copy', () => {
    const r = inproc(['provenance', 'diff', paths['same-claim'].a, emptyFile()]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/processed/);
    expect(r.stdout).toBe('');
    const j = inproc(['provenance', 'diff', paths['same-claim'].a, emptyFile(), '--json']);
    expect(j.status).toBe(2);
    expect(j.stdout).toBe(''); // no half report
  });

  it('an unusable original is named first, also when both are unusable', () => {
    const both = inproc(['provenance', 'diff', emptyFile(), emptyFile()]);
    expect(both.status).toBe(2);
    expect(both.stderr).toMatch(/original/);
    expect(both.stderr).not.toMatch(/processed/);
  });

  it('provenance-cli: Diff with a missing file', () => {
    const missing = path.join(dir, 'nope.png');
    for (const args of [[missing, paths['same-claim'].b], [paths['same-claim'].a, missing]]) {
      const r = inproc(['provenance', 'diff', ...args]);
      expect(r.status).toBe(2);
      expect(r.stderr).toMatch(/ENOENT|cannot read/);
      expect(r.stderr).toMatch(args[0] === missing ? /original/ : /processed/);
      expect(r.stdout).toBe('');
    }
  });

  it('a file over the size limit is an unusable side naming the limit', () => {
    const big = path.join(dir, 'big.png');
    fs.closeSync(fs.openSync(big, 'w'));
    fs.truncateSync(big, 64 * 1024 * 1024 + 1);
    const r = inproc(['provenance', 'diff', big, paths['same-claim'].b]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/original/);
    expect(r.stderr).toMatch(/size limit/);
  });

  it('prints the exit-code reminder only in text mode with exit 0', () => {
    const REMINDER = 'Exit code 0 means a report was produced, not that the image passed any check.';
    expect(diff('lost').stderr.trim()).toBe(REMINDER);
    expect(diff('lost', '--quiet').stderr).toBe('');
    expect(diff('lost', '--json').stderr).toBe('');
    expect(diff('lost', '--fail-on', 'lost').stderr).toBe('');
  });
});

/** The signal lines of the text form as `change type`, in order. */
const textSignals = (out: string) => [...out.matchAll(/^ {2}- (kept|changed|lost|added): type ([\w-]+)/gm)].map((m) => `${m[1]} ${m[2]}`);

describe('every headline, in text and in JSON form', () => {
  it('provenance-comparison: Every headline', () => {
    for (const headline of HEADLINES) {
      const text = diff(headline);
      const json = diff(headline, '--json');
      const o = JSON.parse(json.stdout);
      expect(o.headline).toBe(headline);
      expect(bannedIn(text.stdout), `text of ${headline}`).toEqual([]);
      expect(bannedIn(json.stdout), `json of ${headline}`).toEqual([]);
      expect(bannedIn(text.stderr + json.stderr)).toEqual([]);
      // the two forms say the same thing
      expect(text.stdout).toContain(`headline: ${headline}\n`);
      expect(text.stdout).toContain(`summary: ${o.summary}\n`);
      expect(text.stdout).toContain(`original: outcome ${o.original.outcome}\n`);
      expect(text.stdout).toContain(`processed: outcome ${o.processed.outcome}\n`);
      expect(textSignals(text.stdout)).toEqual(o.signals.map((s: { change: string; type: string }) => `${s.change} ${s.type}`));
      expect(text.stdout).toContain(`notice: ${o.notice}\n`);
      expect(text.stdout).toContain(`prohibited uses: ${o.prohibited_uses}\n`);
      expect(text.stdout).toContain('conclusive: false');
      expect(o.conclusive).toBe(false);
      for (const w of o.warnings as string[]) expect(text.stdout).toContain(`  - ${w}\n`);
    }
  });

  it('shows what differs for a changed signal and the kept signals', () => {
    expect(diff('changed').stdout).toMatch(/- changed: type xmp.*differs claim_kind/);
    expect(diff('survived').stdout).toMatch(/- kept: type xmp/);
  });
});

describe('gates', () => {
  const FIRES: Record<string, Record<HeadlineName, number>> = {
    lost: { survived: 0, changed: 0, lost: 1, nothing_to_preserve: 0 },
    changed: { survived: 0, changed: 1, lost: 1, nothing_to_preserve: 0 },
  };

  it('every headline against every gate value gives the documented exit code and the full report', () => {
    for (const gate of Object.keys(FIRES)) {
      for (const headline of HEADLINES) {
        const r = diff(headline, '--fail-on', gate);
        expect(r.status, `${gate} on ${headline}`).toBe(FIRES[gate][headline]);
        expect(r.stdout).toContain(`headline: ${headline}`);
        expect(r.stdout).toContain(NOTICE);
      }
    }
    for (const headline of HEADLINES) expect(diff(headline).status).toBe(0);
  });

  it('provenance-cli: Gate on lost fires', () => {
    const r = diff('lost', '--fail-on', 'lost');
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('headline: lost');
  });

  it('provenance-cli: Gate on lost ignores changed', () => {
    expect(diff('changed', '--fail-on', 'lost').status).toBe(0);
  });

  it('provenance-cli: Gate on changed fires on lost', () => {
    expect(diff('lost', '--fail-on', 'changed').status).toBe(1);
  });

  it('provenance-cli: Gate cannot clear a pair', () => {
    const r = diff('survived', '--fail-on', 'lost');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain(NOTICE);
    expect(r.stdout).toContain('conclusive: false');
  });

  it('provenance-cli: Wrong gate value', () => {
    for (const bad of ['ai-claim', 'anything']) {
      const r = diff('lost', '--fail-on', bad);
      expect(r.status).toBe(2);
      expect(r.stderr).toContain('lost');
      expect(r.stderr).toContain('changed');
      expect(r.stdout).toBe('');
    }
  });

  it('an unusable side never exits 1 under a gate', () => {
    for (const gate of ['lost', 'changed']) expect(inproc(['provenance', 'diff', paths['same-claim'].a, emptyFile(), '--fail-on', gate]).status).toBe(2);
  });

  it('provenance-cli: Diff gate on the single command', () => {
    for (const gate of ['lost', 'changed']) {
      const r = inproc(['provenance', paths['same-claim'].a, '--fail-on', gate]);
      expect(r.status).toBe(2);
      expect(r.stderr).toContain('ai-claim');
      expect(r.stdout).toBe('');
    }
    expect(inproc(['provenance', paths['same-claim'].a, '--fail-on', 'ai-claim']).status).toBe(1); // the single gate is unchanged
  });
});
