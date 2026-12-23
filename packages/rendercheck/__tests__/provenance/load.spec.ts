/**
 * Tasks 4.1 and 4.2 of the add-ai-image-provenance change: the strict loaders. These are loader-level
 * checks. The command and tool assert the same rules again in tasks 11.2 and 12.2, so the titles here
 * deliberately do not use the "<capability>: <scenario>" form.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadBase64, loadFile } from '../../src/provenance/load';
import { MAX_BASE64_CHARS, MAX_FILE_BYTES } from '../../src/provenance/limits';

let dir: string;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prov-load-'));
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('loadFile', () => {
  it('returns the bytes of a regular file', () => {
    const p = path.join(dir, 'a.bin');
    fs.writeFileSync(p, Buffer.from([1, 2, 3]));
    const r = loadFile(p);
    expect(r.kind).toBe('bytes');
    if (r.kind === 'bytes') expect([...r.bytes]).toEqual([1, 2, 3]);
  });

  it('returns empty bytes for an empty file (the assessor calls it invalid)', () => {
    const p = path.join(dir, 'empty');
    fs.writeFileSync(p, '');
    const r = loadFile(p);
    expect(r.kind === 'bytes' && r.bytes.length).toBe(0);
  });

  it('is a tool error for a missing file', () => {
    expect(loadFile(path.join(dir, 'nope')).kind).toBe('tool_error');
  });

  it('is a tool error for a directory', () => {
    const r = loadFile(dir);
    expect(r.kind).toBe('tool_error');
  });

  it.skipIf(process.platform === 'win32')('is a tool error for a named pipe, without hanging', () => {
    const p = path.join(dir, 'pipe');
    execFileSync('mkfifo', [p]);
    const r = loadFile(p);
    expect(r.kind).toBe('tool_error');
  });

  it.skipIf(process.platform === 'win32')('follows a symlink to a regular file', () => {
    const target = path.join(dir, 'target.bin');
    fs.writeFileSync(target, Buffer.from([9, 8]));
    const link = path.join(dir, 'link.bin');
    fs.symlinkSync(target, link);
    const r = loadFile(link);
    expect(r.kind === 'bytes' && [...r.bytes]).toEqual([9, 8]);
  });

  it.skipIf(process.platform === 'win32')('is a tool error for a symlink to a directory', () => {
    const link = path.join(dir, 'dirlink');
    fs.symlinkSync(dir, link);
    expect(loadFile(link).kind).toBe('tool_error');
  });

  it('reads a file of exactly the limit', () => {
    const p = path.join(dir, 'exact.bin');
    fs.writeFileSync(p, '');
    fs.truncateSync(p, MAX_FILE_BYTES);
    const r = loadFile(p);
    expect(r.kind).toBe('bytes');
    if (r.kind === 'bytes') expect(r.bytes.length).toBe(MAX_FILE_BYTES);
  });

  it('reports a file one byte over the limit as too_large with its size, without reading it', () => {
    const p = path.join(dir, 'big.bin');
    fs.writeFileSync(p, '');
    fs.truncateSync(p, MAX_FILE_BYTES + 1);
    const readSync = vi.spyOn(fs, 'readSync');
    const r = loadFile(p);
    const reads = readSync.mock.calls.length;
    readSync.mockRestore();
    expect(r).toEqual({ kind: 'too_large', size: MAX_FILE_BYTES + 1 });
    expect(reads).toBe(0);
  });

  it('returns all the content when the reported size is too small (file grew, or a /proc style size of 0)', () => {
    const p = path.join(dir, 'grew.bin');
    const content = Buffer.alloc(200_000, 7);
    fs.writeFileSync(p, content);
    const real = fs.fstatSync;
    for (const reported of [0, 10]) {
      const spy = vi.spyOn(fs, 'fstatSync').mockImplementation(((fd: number) => {
        const st = real(fd);
        return Object.assign(Object.create(Object.getPrototypeOf(st)), st, { size: reported });
      }) as typeof fs.fstatSync);
      const r = loadFile(p);
      spy.mockRestore();
      expect(r.kind === 'bytes' && Buffer.from(r.bytes).equals(content), `reported ${reported}`).toBe(true);
    }
  });

  it('says too_large when the file turns out larger than the limit although it reported a small size', () => {
    const p = path.join(dir, 'grew-big.bin');
    fs.writeFileSync(p, '');
    fs.truncateSync(p, MAX_FILE_BYTES + 1);
    const real = fs.fstatSync;
    const spy = vi.spyOn(fs, 'fstatSync').mockImplementation(((fd: number) => {
      const st = real(fd);
      return Object.assign(Object.create(Object.getPrototypeOf(st)), st, { size: 5 });
    }) as typeof fs.fstatSync);
    const r = loadFile(p);
    spy.mockRestore();
    expect(r).toEqual({ kind: 'too_large', size: MAX_FILE_BYTES + 1 });
  });

  it('checks the descriptor it opened, not the path again', () => {
    const p = path.join(dir, 'fd.bin');
    fs.writeFileSync(p, Buffer.from([1]));
    const stat = vi.spyOn(fs, 'statSync');
    const lstat = vi.spyOn(fs, 'lstatSync');
    loadFile(p);
    const calls = stat.mock.calls.length + lstat.mock.calls.length;
    stat.mockRestore();
    lstat.mockRestore();
    expect(calls).toBe(0);
  });

  it('never throws for an unreadable path', () => {
    expect(() => loadFile('')).not.toThrow();
    expect(loadFile('').kind).toBe('tool_error');
    expect(loadFile('\0bad').kind).toBe('tool_error');
  });
});

const b64 = (b: Buffer) => b.toString('base64');

describe('loadBase64', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

  /** Spy on the decoder so a rejection can be shown to happen before any decoding. */
  function noDecoding(run: () => ReturnType<typeof loadBase64>) {
    const from = vi.spyOn(Buffer, 'from');
    const r = run();
    const decoded = from.mock.calls.some((c) => c[1] === 'base64');
    from.mockRestore();
    return { r, decoded };
  }

  it('decodes valid base64, with and without padding characters', () => {
    for (const bytes of [Buffer.from('a'), Buffer.from('ab'), Buffer.from('abc'), png]) {
      const r = loadBase64(b64(bytes));
      expect(r.kind === 'bytes' && Buffer.from(r.bytes).equals(bytes)).toBe(true);
    }
  });

  it('accepts an empty string as empty bytes', () => {
    const r = loadBase64('');
    expect(r.kind === 'bytes' && r.bytes.length).toBe(0);
  });

  it('removes one data URI prefix, including types with + . and -', () => {
    for (const prefix of ['data:image/png;base64,', 'data:image/svg+xml;base64,', 'data:image/vnd.x-y;base64,']) {
      const r = loadBase64(prefix + b64(png));
      expect(r.kind === 'bytes' && Buffer.from(r.bytes).equals(png)).toBe(true);
    }
  });

  it('removes at most one prefix', () => {
    const p = 'data:image/png;base64,';
    expect(loadBase64(p + p + b64(png)).kind).toBe('tool_error');
  });

  it('is case sensitive about the prefix', () => {
    expect(loadBase64('DATA:image/png;base64,' + b64(png)).kind).toBe('tool_error');
  });

  it('rejects padding after a full block', () => {
    expect(loadBase64('AAAA=').kind).toBe('tool_error');
    expect(loadBase64('AAAA====').kind).toBe('tool_error');
  });

  it('does not accept a prefix that is not an image type', () => {
    expect(loadBase64('data:text/plain;base64,' + b64(png)).kind).toBe('tool_error');
  });

  it('rejects an over-long string before decoding', () => {
    const { r, decoded } = noDecoding(() => loadBase64('A'.repeat(MAX_BASE64_CHARS + 4)));
    expect(r.kind).toBe('tool_error');
    expect(decoded).toBe(false);
  });

  it('measures the length after the prefix is removed', () => {
    const atLimit = 'A'.repeat(MAX_BASE64_CHARS);
    expect(loadBase64('data:image/png;base64,' + atLimit).kind).toBe('too_large'); // within the cap, decodes past 64 MiB
    expect(loadBase64('data:image/png;base64,' + atLimit + 'AAAA').kind).toBe('tool_error'); // over the cap once stripped
  });

  it('rejects 89,478,489 characters', () => {
    const { r, decoded } = noDecoding(() => loadBase64('A'.repeat(89_478_489)));
    expect(r.kind).toBe('tool_error');
    expect(decoded).toBe(false);
  });

  it('rejects a bad character, a bad length, padding in the middle and whitespace, all before decoding', () => {
    for (const bad of ['AB!D', 'A'.repeat(1001), 'QUJD=QUJD', 'QUJD\nQUJD', ' QUJD', 'QUJD ', 'QU\tD', 'A===', '=AAA', 'QUJ-', 'QUJ_']) {
      const { r, decoded } = noDecoding(() => loadBase64(bad));
      expect(r.kind, JSON.stringify(bad)).toBe('tool_error');
      expect(decoded, JSON.stringify(bad)).toBe(false);
    }
  });

  it('says why it refused', () => {
    const r = loadBase64('AB!D');
    expect(r.kind === 'tool_error' && r.message).toMatch(/base64/i);
  });

  it('returns too_large for valid base64 that decodes past the limit, without decoding it', () => {
    const chars = Math.ceil((MAX_FILE_BYTES + 1) / 3) * 4; // within the string cap
    expect(chars).toBeLessThanOrEqual(MAX_BASE64_CHARS);
    const { r, decoded } = noDecoding(() => loadBase64('A'.repeat(chars)));
    expect(r.kind).toBe('too_large');
    expect(decoded).toBe(false);
  });

  it('counts padding when it measures the decoded size', () => {
    // MAX_FILE_BYTES = 3k + 1, so the longest legal string ends in "==": 2 padding characters.
    const full = Math.floor(MAX_FILE_BYTES / 3) * 4;
    const exact = loadBase64('A'.repeat(full) + 'AA==');
    expect(exact.kind).toBe('bytes');
    if (exact.kind === 'bytes') expect(exact.bytes.length).toBe(MAX_FILE_BYTES);
    expect(loadBase64('A'.repeat(full) + 'AAA=').kind).toBe('too_large');
  });
});
