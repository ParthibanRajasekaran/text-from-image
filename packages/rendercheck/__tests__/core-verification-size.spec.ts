/** Scenarios of core-verification added by bound-image-size: bounded dimensions and total error handling. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { decodeImage } from '../src/core/image';
import { cliErrorMessage } from '../src/cli/errors';
import { verifyText } from '../src/core';

const root = path.join(__dirname, '..');
const tsx = path.join(root, '..', '..', 'node_modules', '.bin', 'tsx');
const command: [string, string] = fs.existsSync(tsx) ? [tsx, path.join(root, 'src', 'cli', 'index.ts')] : [process.execPath, path.join(root, 'dist', 'cli', 'index.js')];

const crc = (b: Buffer) => {
  let c = ~0;
  for (const x of b) {
    c ^= x;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return (~c) >>> 0;
};
const chunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
/** A PNG that declares a size and holds no pixels at all: a few dozen bytes. */
function hugePng(w: number, h: number): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IEND', Buffer.alloc(0))]);
}
/** A JPEG that declares a size in its start-of-frame marker and holds no scan data. */
function hugeJpeg(w: number, h: number): Buffer {
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 255, w >> 8, w & 255, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), sof, Buffer.from([0xff, 0xd9])]);
}

let dir: string;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-size-'));
  fs.writeFileSync(path.join(dir, 'huge.png'), hugePng(30_000, 30_000));
  fs.writeFileSync(path.join(dir, 'huge.jpg'), hugeJpeg(30_000, 30_000));
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

function run(args: string[]) {
  return new Promise<{ status: number | null; stdout: string; stderr: string; peakMb: number }>((resolve) => {
    const child = spawn(command[0], [command[1], ...args], { env: { ...process.env, RENDERCHECK_NO_USAGE_LOG: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d: Buffer) => (stdout += d));
    child.stderr.on('data', (d: Buffer) => (stderr += d));
    child.on('close', (status) => resolve({ status, stdout, stderr, peakMb: 0 }));
  });
}

describe('image size', () => {
  it('core-verification: Huge dimensions are an error', async () => {
    expect(() => decodeImage(hugePng(30_000, 30_000))).toThrow(/RenderCheck:.*30000x30000.*100 million/);
    expect(() => decodeImage(hugeJpeg(30_000, 30_000))).toThrow(/RenderCheck:.*30000x30000.*100 million/);
    // the library rejects too, before the OCR engine sees the file
    await expect(verifyText({ image: hugePng(30_000, 30_000), expected: 'x' })).rejects.toThrow(/too large/i);
    // an ordinary screenshot is untouched
    expect(decodeImage(fs.readFileSync(path.join(__dirname, 'fixtures', 'total-usd.png'))).width).toBeGreaterThan(100);
    for (const f of ['huge.png', 'huge.jpg']) {
      for (const sub of [['read'], ['verify', '--expect', 'x']]) {
        const r = await run([sub[0], path.join(dir, f), ...sub.slice(1)]);
        expect(r.status, `${sub.join(' ')} ${f}\n${r.stderr}`).toBe(2);
        expect(r.stderr.trim().split('\n').length, r.stderr).toBe(1);
        expect(r.stderr).toMatch(/30000x30000/);
        expect(r.stderr).toMatch(/100 million/);
      }
    }
  }, 120_000);
});

describe('error handling', () => {
  it('core-verification: Odd rejections are exit 2', () => {
    const values: unknown[] = [undefined, null, 'boom', 42, { code: 'X' }, { message: 'm' }, new Error('RenderCheck: x'), Object.create(null), [1, 2]];
    for (const v of values) {
      const m = cliErrorMessage(v);
      expect(typeof m).toBe('string');
      expect(m.length).toBeGreaterThan(0);
      expect(m).not.toMatch(/^RenderCheck:/);
    }
    expect(cliErrorMessage(new Error('RenderCheck: x'))).toBe('x');
    // the command line uses it for every failure
    const src = fs.readFileSync(path.join(root, 'src', 'cli', 'index.ts'), 'utf8');
    expect(src).toContain('console.error(`rendercheck: ${cliErrorMessage(e)}`);');
  });
});
