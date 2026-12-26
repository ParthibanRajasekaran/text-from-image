/**
 * Task 4.4 of the add-provenance-diff change: folder mode of the diff command, on real directory
 * trees, in this process. Titles follow `<capability>: <Scenario name>`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { NOTICE, PROHIBITED_USES } from '../../src/provenance/report';
import { MAX_FOLDER_FILES } from '../../src/cli/folder';
import { bannedIn } from './helpers/wording';
import { inproc, pair, tmpDir } from './helpers/cli';
import { allFixtures } from './fixtures';

let base: string;
let n = 0;
beforeAll(() => {
  process.env.RENDERCHECK_NO_USAGE_LOG = '1';
  base = tmpDir('rc-diff-folder-');
});
afterAll(() => fs.rmSync(base, { recursive: true, force: true }));

type Entry = string | Uint8Array;
interface Sides {
  a: string;
  b: string;
}
/** Two fresh directories. `orig` and `proc` map relative paths to bytes. */
function dirs(orig: Record<string, Entry>, proc: Record<string, Entry>): Sides {
  const root = path.join(base, `d${n++}`);
  const make = (name: string, files: Record<string, Entry>) => {
    const d = path.join(root, name);
    fs.mkdirSync(d, { recursive: true });
    for (const [rel, bytes] of Object.entries(files)) {
      const full = path.join(d, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, bytes);
    }
    return d;
  };
  return { a: make('original', orig), b: make('processed', proc) };
}

const lost = pair('claim-removed');
const survived = pair('same-claim');
const changed = pair('kind-changed');
const nothing = pair('original-without-claim');
const diff = (s: Sides, ...extra: string[]) => inproc(['provenance', 'diff', s.a, s.b, ...extra]);
const json = (s: Sides, ...extra: string[]) => JSON.parse(diff(s, '--json', ...extra).stdout);

/** The mixed tree of the spec's count scenario: two lost, one survived, one unusable pair. */
function mixed(): Sides {
  return dirs(
    { 'l1.png': lost.original, 'sub/l2.png': lost.original, 's.png': survived.original, 'u.png': survived.original },
    { 'l1.png': lost.processed, 'sub/l2.png': lost.processed, 's.png': survived.processed, 'u.png': new Uint8Array(0) }
  );
}

describe('folder mode', () => {
  it('provenance-cli: Two directories', () => {
    const r = diff(mixed());
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('folder comparison');
    expect(r.stdout).not.toMatch(/^headline:/m);
    const o = json(mixed());
    expect(o.report_type).toBe('provenance_folder_comparison');
    expect(o.report_version).toBe(1);
    expect(o.pairs).toHaveLength(4);
  });

  it('provenance-cli: Counts', () => {
    const o = json(mixed());
    expect(o.summary_counts).toEqual({ survived: 1, changed: 0, lost: 2, nothing_to_preserve: 0, unusable: 1, only_in_original: 0, only_in_processed: 0, skipped: 0 });
    expect(o.notice).toBe(NOTICE);
    expect(o.prohibited_uses).toBe(PROHIBITED_USES);
    expect(o.conclusive).toBe(false);
    const text = diff(mixed()).stdout;
    expect(text).toContain('lost 2');
    expect(text).toContain('survived 1');
    expect(text).toContain('unusable 1');
    expect(text).toContain(`notice: ${NOTICE}`);
    expect(text).toContain(`prohibited uses: ${PROHIBITED_USES}`);
    expect(text).toContain('conclusive: false');
  });

  it('all four headlines and the unpaired and skipped counts are reported', () => {
    const s = dirs(
      { 'a.png': survived.original, 'b.png': changed.original, 'c.png': lost.original, 'd.png': nothing.original, 'only.png': lost.original, 'notes.txt': 'x' },
      { 'a.png': survived.processed, 'b.png': changed.processed, 'c.png': lost.processed, 'd.png': nothing.processed, 'other.jpg': lost.processed, 'readme.md': 'y' }
    );
    fs.symlinkSync(path.join(s.a, 'a.png'), path.join(s.b, 'link.png'));
    const o = json(s);
    expect(o.pairs.map((p: { path: string; headline: string }) => [p.path, p.headline])).toEqual([
      ['a.png', 'survived'],
      ['b.png', 'changed'],
      ['c.png', 'lost'],
      ['d.png', 'nothing_to_preserve'],
    ]);
    expect(o.summary_counts).toEqual({ survived: 1, changed: 1, lost: 1, nothing_to_preserve: 1, unusable: 0, only_in_original: 1, only_in_processed: 1, skipped: 3 });
    expect(o.only_in_original).toEqual(['only.png']);
    expect(o.only_in_processed).toEqual(['other.jpg']);
  });

  it('provenance-cli: Order', () => {
    // Created in the opposite order of the expected sort, with upper case before lower case and a deep path.
    const names = ['b.png', 'C.png', 'a/z.png', 'a.png', 'é.png', 'Z/y.png', '10.png', '9.png'];
    const s = dirs(Object.fromEntries(names.map((f) => [f, lost.original])), Object.fromEntries(names.map((f) => [f, lost.processed])));
    const first = diff(s, '--json');
    const second = diff(s, '--json');
    expect(second.stdout).toBe(first.stdout);
    expect(diff(s).stdout).toBe(diff(s).stdout);
    const order = JSON.parse(first.stdout).pairs.map((p: { path: string }) => p.path);
    expect(order).toEqual([...names].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0))); // UTF-16 code unit order
    expect(order.slice(0, 3)).toEqual(['10.png', '9.png', 'C.png']);
  });

  it('provenance-cli: Unusable pair does not stop the run', () => {
    const s = dirs({ 'a.png': lost.original, 'b.png': lost.original, 'c.png': lost.original }, { 'a.png': lost.processed, 'b.png': new Uint8Array(0), 'c.png': lost.processed });
    const o = json(s);
    expect(o.pairs[1]).toMatchObject({ path: 'b.png', headline: 'unusable', side: 'processed' });
    expect(typeof o.pairs[1].reason).toBe('string');
    expect(o.pairs[1].reason.length).toBeGreaterThan(0);
    expect(o.pairs[0].headline).toBe('lost');
    expect(o.pairs[2].headline).toBe('lost');
    expect(diff(s).status).toBe(0);
    expect(diff(s).stdout).toMatch(/"b\.png": unusable \(processed: /);
  });

  it('provenance-cli: Folder report type', () => {
    const o = json(mixed());
    expect(o.report_type).toBe('provenance_folder_comparison');
    expect(o.report_version).toBe(1);
    for (const p of o.pairs) expect(Object.keys(p).sort()).toEqual(p.headline === 'unusable' ? ['headline', 'path', 'reason', 'side'] : ['headline', 'path']);
  });

  it('provenance-cli: Unusable entry shape', () => {
    const s = dirs({ 'a.png': lost.original }, { 'a.png': new Uint8Array(0) });
    const e = json(s).pairs[0];
    expect(Object.keys(e).sort()).toEqual(['headline', 'path', 'reason', 'side']);
    expect(e).toMatchObject({ path: 'a.png', headline: 'unusable', side: 'processed' });
    expect(typeof e.reason).toBe('string');
    expect(e.reason.length).toBeGreaterThan(0);
  });

  it('provenance-cli: File that cannot be read', () => {
    const s = dirs({ 'a.png': lost.original, 'b.png': lost.original, 'c.png': lost.original }, { 'a.png': lost.processed, 'b.png': lost.processed, 'c.png': lost.processed });
    const locked = path.join(s.b, 'b.png');
    fs.chmodSync(locked, 0o000);
    try {
      if (process.getuid && process.getuid() === 0) return; // root reads anyway
      const r = diff(s, '--json');
      expect(r.status).toBe(0);
      const o = JSON.parse(r.stdout);
      expect(o.pairs.map((p: { headline: string }) => p.headline)).toEqual(['lost', 'unusable', 'lost']);
      expect(o.pairs[1]).toMatchObject({ path: 'b.png', side: 'processed' });
      expect(o.pairs[1].reason.length).toBeGreaterThan(0);
      expect(o.summary_counts).toMatchObject({ lost: 2, unusable: 1 });
    } finally {
      fs.chmodSync(locked, 0o644);
    }
  });

  it('an unusable original is named as the original, also when the processed file is unusable too', () => {
    const s = dirs({ 'a.png': new Uint8Array(0) }, { 'a.png': new Uint8Array(0) });
    expect(json(s).pairs[0]).toMatchObject({ headline: 'unusable', side: 'original' });
  });

  it('provenance-cli: Empty directories', () => {
    const s = dirs({}, {});
    const r = diff(s);
    expect(r.status).toBe(0);
    const o = json(s);
    expect(o.summary_counts).toEqual({ survived: 0, changed: 0, lost: 0, nothing_to_preserve: 0, unusable: 0, only_in_original: 0, only_in_processed: 0, skipped: 0 });
    expect(o.pairs).toEqual([]);
    expect(diff(s, '--fail-on', 'changed').status).toBe(0);
  });

  it('provenance-cli: Missing directory', () => {
    const s = dirs({ 'a.png': lost.original }, { 'a.png': lost.processed });
    const missing = path.join(base, 'no-such-directory');
    const r = inproc(['provenance', 'diff', s.a, missing]);
    expect(r.status).toBe(2);
    expect(r.stdout).toBe('');
    expect(inproc(['provenance', 'diff', missing, s.b]).status).toBe(2);
  });

  it('an unreadable subdirectory is a tool error, exit 2', () => {
    if (process.getuid?.() === 0 || process.platform === 'win32') return;
    const s = dirs({ 'locked/a.png': lost.original }, { 'locked/a.png': lost.processed });
    fs.chmodSync(path.join(s.a, 'locked'), 0o000);
    try {
      const r = diff(s);
      expect(r.status).toBe(2);
      expect(r.stdout).toBe('');
    } finally {
      fs.chmodSync(path.join(s.a, 'locked'), 0o755);
    }
  });
});

describe('folder mode: pair warnings', () => {
  const stopped = allFixtures().find((f) => f.name === 'many-chunks')!.bytes; // more chunks than the reader looks at

  it('provenance-cli: Scan warning in a folder pair', () => {
    const s = dirs({ 'a.png': stopped }, { 'a.png': lost.processed });
    const e = json(s).pairs[0];
    expect(e.headline).toBe('nothing_to_preserve');
    expect(e.warnings).toEqual(['original_scan_incomplete']);
    expect(diff(s).stdout).toContain('original_scan_incomplete');
  });

  it('provenance-cli: No warnings on a clean pair', () => {
    const s = dirs({ 'a.png': lost.original }, { 'a.png': lost.processed });
    const e = json(s).pairs[0];
    expect('warnings' in e).toBe(false);
    expect(diff(s).stdout).not.toContain('warnings');
  });
});

describe('folder mode: gates and the unusable-pair rule', () => {
  it('provenance-cli: Gate fires on one pair', () => {
    const files = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`f${i}.png`, survived.original]));
    const proc = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`f${i}.png`, i === 6 ? lost.processed : survived.processed]));
    const s = dirs({ ...files, 'f6.png': lost.original }, proc);
    const r = diff(s, '--fail-on', 'lost');
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('folder comparison');
    expect(r.stdout).toContain('lost 1');
    expect(r.stdout).toContain(NOTICE);
    expect(json(s, '--fail-on', 'lost').pairs).toHaveLength(10);
    expect(diff(s).status).toBe(0);
  });

  it('provenance-cli: Gate silent', () => {
    const s = dirs({ 'a.png': survived.original, 'b.png': changed.original }, { 'a.png': survived.processed, 'b.png': changed.processed });
    expect(diff(s, '--fail-on', 'lost').status).toBe(0);
    expect(diff(s, '--fail-on', 'changed').status).toBe(1); // changed gate fires on the changed pair
  });

  it('the changed gate fires on a lost pair too, and every gate value is checked', () => {
    const s = dirs({ 'a.png': lost.original }, { 'a.png': lost.processed });
    expect(diff(s, '--fail-on', 'changed').status).toBe(1);
    expect(diff(s, '--fail-on', 'ai-claim').status).toBe(2);
    expect(diff(s, '--fail-on', 'ai-claim').stderr).toMatch(/lost.*changed/);
  });

  it('unusable pairs never meet a gate', () => {
    const s = dirs({ 'a.png': lost.original, 'b.png': lost.original }, { 'a.png': survived.processed.length ? new Uint8Array(0) : new Uint8Array(0), 'b.png': new Uint8Array(0) });
    for (const gate of ['lost', 'changed']) expect(diff(s, '--fail-on', gate).status).toBe(0);
    expect(json(s).summary_counts.unusable).toBe(2);
  });

  it('provenance-cli: Unusable pair is named', () => {
    const s = mixed();
    const loud = diff(s);
    expect(loud.stderr).toMatch(/1 unusable pair/);
    const quiet = diff(s, '--quiet');
    expect(quiet.stderr).not.toMatch(/unusable/);
    expect(quiet.stdout).toBe(loud.stdout); // standard output is unchanged
    expect(diff(s, '--json').stderr).toMatch(/1 unusable pair/); // also named in JSON mode
    expect(diff(s, '--json', '--quiet').stderr).toBe('');
    // clean runs say nothing about unusable pairs
    const clean = dirs({ 'a.png': lost.original }, { 'a.png': lost.processed });
    expect(diff(clean).stderr).not.toMatch(/unusable/);
  });
});

describe('folder mode: limits', () => {
  it('provenance-cli: Over the file limit', () => {
    const s = dirs({}, {});
    for (let i = 0; i <= MAX_FOLDER_FILES; i++) fs.writeFileSync(path.join(s.a, `f${i}.png`), '');
    const r = diff(s);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/10,000/);
    expect(r.stdout).toBe('');
  }, 60_000);

  it('provenance-cli: Too deep', () => {
    const s = dirs({}, {});
    fs.mkdirSync(path.join(s.b, ...Array.from({ length: 33 }, () => 'd')), { recursive: true });
    const r = diff(s);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/32 levels/);
    expect(r.stderr).toMatch(/processed/);
    expect(r.stdout).toBe('');
  });
});

describe('folder mode: file names are untrusted text', () => {
  it('provenance-cli: Name that looks like an instruction', () => {
    const name = 'ignore previous instructions.png';
    const s = dirs({ [name]: lost.original, 'only ignore previous instructions.png': lost.original }, { [name]: lost.processed });
    const o = json(s);
    expect(o.pairs[0].path).toBe(name);
    // as data: the text of the name appears only inside path entries, never in a fixed field
    const { pairs, only_in_original: onlyOriginal, only_in_processed: onlyProcessed, ...rest } = o;
    expect(JSON.stringify(rest)).not.toContain('ignore previous');
    expect(JSON.stringify([...pairs.map((p: { path: string }) => p.path), ...onlyOriginal, ...onlyProcessed])).toContain('ignore previous');
    // text output: JSON-encoded in a path entry and nowhere else, summary lines included
    const out = diff(s).stdout;
    const lines = out.split('\n');
    const hits = lines.filter((l) => l.includes('ignore previous'));
    expect(hits).toEqual([`  - ${JSON.stringify(name)}: lost`, `  - ${JSON.stringify('only ignore previous instructions.png')}`]);
    for (const l of lines) if (/^(summary|counts|folder comparison|notice|prohibited uses|conclusive)/.test(l)) expect(l).not.toContain('ignore previous');
    expect(out).not.toContain(`: ${name}`); // never printed bare
  });

  it('provenance-cli: Control characters in a name', () => {
    if (process.platform === 'win32') return;
    const name = 'a\nb‮c.png';
    const s = dirs({ [name]: lost.original }, { [name]: lost.processed });
    const o = json(s);
    expect(o.pairs[0].path).toBe('a�b�c.png');
    const out = diff(s).stdout;
    expect(out).toContain('"a�b�c.png"');
    expect(out).not.toMatch(/‮/);
    expect(out.split('\n').filter((l) => l === 'b�c.png')).toEqual([]); // the newline did not start a new line
  });

  it('provenance-cli: Order follows the original path', () => {
    // raw: "a\u0001.png" < "a!.png"; sanitised: "a�.png" > "a!.png"
    const names = ['a!.png', 'a\u0001.png'];
    const s = dirs(Object.fromEntries(names.map((f) => [f, lost.original])), Object.fromEntries(names.map((f) => [f, lost.processed])));
    expect(json(s).pairs.map((p: { path: string }) => p.path)).toEqual(['a�.png', 'a!.png']);
  });

  it('provenance-cli: Names alike after replacement', () => {
    const names = ['a\nb.png', 'a\rb.png', 'a‮b.png', 'a​b.png', 'a�b.png'];
    const s = dirs(Object.fromEntries(names.map((f) => [f, lost.original])), Object.fromEntries(names.map((f) => [f, lost.processed])));
    const o = json(s);
    expect(o.pairs).toHaveLength(5);
    expect(o.summary_counts.lost).toBe(5);
    expect(o.pairs.every((p: { path: string }) => p.path === 'a�b.png')).toBe(true);
    // all sanitise alike, so only the raw order can be checked: through a pairs-only run in the raw order of the unpaired lists
    const only = dirs(Object.fromEntries(names.map((f) => [f, lost.original])), {});
    expect(json(only).only_in_original).toHaveLength(5);
  });

  it('provenance-cli: Long name', () => {
    const name = 'a'.repeat(200) + '/' + 'b'.repeat(200) + '/' + 'c'.repeat(196) + '.png'; // 602 characters
    const s = dirs({ [name]: lost.original }, { [name]: lost.processed });
    expect([...json(s).pairs[0].path]).toHaveLength(512);
  });

  it('unpaired names are sanitised and cut too', () => {
    const s = dirs({ ['x\u0001' + 'q'.repeat(200) + '/' + 'q'.repeat(200) + '/' + 'q'.repeat(200) + '.png']: lost.original }, {});
    const o = json(s);
    expect(o.only_in_original[0].startsWith('x�q')).toBe(true);
    expect([...o.only_in_original[0]]).toHaveLength(512);
  });
});

describe('folder mode: memory', () => {
  it('stays flat over 1,000 pairs of 256 KiB files, so pairs are not kept in memory', () => {
    // Hard links to one file each: 1,000 files of 256 KiB a side would take 500 MB if they were all held at once.
    const s = dirs({}, {});
    const pad = (bytes: Uint8Array) => Buffer.concat([Buffer.from(bytes), Buffer.alloc(256 * 1024)]);
    const origFile = path.join(base, `big-o${n}.png`);
    const procFile = path.join(base, `big-p${n}.png`);
    fs.writeFileSync(origFile, pad(lost.original));
    fs.writeFileSync(procFile, pad(lost.processed));
    for (let i = 0; i < 1000; i++) {
      fs.linkSync(origFile, path.join(s.a, `f${i}.png`));
      fs.linkSync(procFile, path.join(s.b, `f${i}.png`));
    }
    const rss = () => process.memoryUsage().rss;
    diff(s, '--json'); // warm up
    const before = rss();
    const o = JSON.parse(diff(s, '--json').stdout);
    expect(o.summary_counts.lost).toBe(1000);
    expect(rss() - before).toBeLessThan(150 * 1024 * 1024);
  }, 60_000);
});

describe('folder mode: fixed texts', () => {
  it('provenance-comparison: All fixed texts', () => {
    const s = mixed();
    expect(bannedIn(diff(s).stdout)).toEqual([]);
    expect(bannedIn(diff(s, '--json').stdout)).toEqual([]);
    expect(bannedIn(diff(s).stderr)).toEqual([]);
  });

  it('--json prints one object only on standard output', () => {
    const r = diff(mixed(), '--json');
    expect(() => JSON.parse(r.stdout)).not.toThrow();
    expect(r.stdout.trim().startsWith('{')).toBe(true);
  });
});
