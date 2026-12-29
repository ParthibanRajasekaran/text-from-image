/** Scenarios of core-verification added by harden-agent-surfaces: bounded analysis and one error prefix. */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { highlightDiff, similarity } from '../src/core/text';
import { evaluateOcr } from '../src/core/verify';

const root = path.join(__dirname, '..');
const tsx = path.join(root, '..', '..', 'node_modules', '.bin', 'tsx');
const command: [string, string] = fs.existsSync(tsx) ? [tsx, path.join(root, 'src', 'cli', 'index.ts')] : [process.execPath, path.join(root, 'dist', 'cli', 'index.js')];

describe('bounded analysis', () => {
  it('core-verification: Long mismatch stays bounded', () => {
    const rnd = (seed: number, n: number) => {
      let s = seed;
      let out = '';
      for (let i = 0; i < n; i++) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        out += 'abcdefghij klmnop'[s % 17];
      }
      return out;
    };
    const a = rnd(1, 16_000);
    const b = rnd(2, 16_000);
    const t0 = Date.now();
    const sim = similarity(a, b);
    const d = highlightDiff(a, b);
    const ocr = { text: b, words: [], lines: [], metrics: { durationMs: 0 } };
    const ev = evaluateOcr(ocr, a);
    expect(Date.now() - t0).toBeLessThan(5_000);
    expect(sim).toBeLessThan(1);
    expect(d.expected.length).toBeGreaterThan(0);
    expect(ev.found).toBe(false);
  });
});

describe('error prefix', () => {
  it('core-verification: Single prefix', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-prefix-'));
    const empty = path.join(dir, 'empty.png');
    fs.writeFileSync(empty, '');
    for (const args of [['read', empty], ['verify', empty, '--expect', 'x', '--min-confidence', '500']]) {
      const r = spawnSync(command[0], [command[1], ...args], { encoding: 'utf8', timeout: 60_000, env: { ...process.env, RENDERCHECK_NO_USAGE_LOG: '1' } });
      expect(r.status).toBe(2);
      expect(r.stderr.startsWith('rendercheck: ')).toBe(true);
      expect(r.stderr).not.toContain('RenderCheck:');
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }, 60_000);
});
