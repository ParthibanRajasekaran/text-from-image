/**
 * Scenarios of core-verification (change harden-core-verification). Titles are
 * "core-verification: <Scenario name>"; core-verification-traceability.spec.ts checks that every
 * scenario of the change has one.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { shutdown, verifyText } from '../src/core';
import { createServer } from '../src/mcp/server';
import { toShowText } from '../src/playwright/matcher';
import { comfyPrompt } from './provenance/builders/generators';
import { simplePng, textChunk } from './provenance/builders/png';

const root = path.join(__dirname, '..');
const fxPath = (n: string) => path.join(__dirname, 'fixtures', `${n}.png`);
const fx = (n: string) => fs.readFileSync(fxPath(n));
const entry = path.join(root, 'src', 'cli', 'index.ts');
const tsx = path.join(root, '..', '..', 'node_modules', '.bin', 'tsx');
const built = path.join(root, 'dist', 'cli', 'index.js');
const command: [string, string] = fs.existsSync(tsx) ? [tsx, entry] : [process.execPath, built];

let dir: string;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-core-'));
  fs.writeFileSync(path.join(dir, 'empty.png'), '');
  fs.writeFileSync(path.join(dir, 'gif.gif'), Buffer.from('GIF89a'));
  const png = fx('total-usd');
  fs.writeFileSync(path.join(dir, 'truncated.png'), png.subarray(0, Math.floor(png.length / 2)));
  fs.mkdirSync(path.join(dir, 'a-directory'));
});
afterAll(async () => {
  await shutdown();
  fs.rmSync(dir, { recursive: true, force: true });
});

function cli(args: string[], env: Record<string, string> = {}) {
  const r = spawnSync(command[0], [command[1], ...args], {
    encoding: 'utf8',
    timeout: 120_000,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, RENDERCHECK_NO_USAGE_LOG: '1', ...env },
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

async function connect() {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const server = createServer('test');
  await server.connect(a);
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(b);
  return client;
}
type Res = { content: { text: string }[]; isError?: boolean };
const call = async (client: Client, name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as Res;

describe('bad input', () => {
  it('core-verification: Corrupt image is exit 2', () => {
    for (const f of ['empty.png', 'gif.gif', 'truncated.png']) {
      for (const sub of [['read', path.join(dir, f)], ['verify', path.join(dir, f), '--expect', 'x']]) {
        const r = cli(sub);
        expect(r.status, `${sub.join(' ')}\n${r.stderr}`).toBe(2);
        expect(r.stderr.trim().split('\n').length, r.stderr).toBe(1);
        expect(r.stderr).toMatch(/RenderCheck|rendercheck/);
        expect(r.stderr).not.toMatch(/at .*node_modules|node:internal/);
      }
    }
  }, 240_000);

  it('core-verification: MCP survives bad input', async () => {
    const client = await connect();
    for (const tool of ['read_text', 'verify_text']) {
      const extra = tool === 'verify_text' ? { expected: 'x' } : {};
      for (const bad of [{ image_path: path.join(dir, 'truncated.png') }, { image_base64: '!!!notbase64' }, { image_path: path.join(dir, 'gif.gif') }]) {
        const res = await call(client, tool, { ...bad, ...extra });
        expect(res.isError, JSON.stringify(res)).toBe(true);
      }
    }
    const { tools } = await client.listTools();
    expect(tools.length).toBe(4);
  }, 120_000);
});

describe('image loader', () => {
  it('core-verification: Both inputs rejected', async () => {
    const client = await connect();
    const res = await call(client, 'verify_text', { image_path: fxPath('total-usd'), image_base64: fx('total-usd').toString('base64'), expected: 'Total: $14.00' });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toMatch(/one of|either|not both/i);
  });

  it('core-verification: Data URL with a parameter', async () => {
    const client = await connect();
    const b64 = fx('total-usd').toString('base64');
    const res = await call(client, 'verify_text', { image_base64: `data:image/png;charset=utf-8;base64,${b64}`, expected: 'Total: $14.00' });
    expect(res.isError).toBeFalsy();
    expect(JSON.parse(res.content[0].text).pass).toBe(true);
  }, 60_000);

  it('core-verification: Non-regular file', async () => {
    const client = await connect();
    const res = await call(client, 'read_text', { image_path: path.join(dir, 'a-directory') });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toMatch(/regular file/i);
    const r = cli(['read', path.join(dir, 'a-directory')]);
    expect(r.status).toBe(2);
  }, 60_000);
});

describe('options', () => {
  it('core-verification: Bad threshold is exit 2', () => {
    for (const bad of [['--min-confidence', 'abc'], ['--min-contrast', '4,5'], ['--min-confidence', '500'], ['--min-contrast', '0'], ['--min-confidence', '']]) {
      const r = cli(['verify', fxPath('total-usd'), '--expect', 'Total: $14.00', ...bad]);
      expect(r.status, bad.join(' ')).toBe(2);
      expect(r.stderr).toContain(bad[0]);
    }
  }, 240_000);

  it('core-verification: Oversize region is clamped', async () => {
    const plain = await verifyText({ image: fx('total-usd'), expected: 'Total: $14.00' });
    const big = await verifyText({ image: fx('total-usd'), expected: 'Total: $14.00', options: { region: { x: 0, y: 0, width: 5000, height: 5000 } } });
    expect(plain.pass).toBe(true);
    expect(big.pass).toBe(true);
    expect(Math.abs(big.confidence - plain.confidence)).toBeLessThan(5);
  }, 60_000);

  it('core-verification: Outside region is an error', async () => {
    await expect(verifyText({ image: fx('total-usd'), expected: 'x', options: { region: { x: 5000, y: 5000, width: 10, height: 10 } } })).rejects.toThrow(/RenderCheck:.*region.*\d+x\d+/);
    const r = cli(['verify', fxPath('total-usd'), '--expect', 'x', '--region', '5000,5000,10,10']);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/\d+x\d+/);
  }, 120_000);
});

describe('absence', () => {
  const run = (received: unknown, expected: string, options = {}, isNot = false) =>
    toShowText.call({ isNot }, received as never, expected, { timeout: 0, ...options });
  const fakePage = (shot: Buffer) => ({ goto: () => undefined, screenshot: vi.fn(async () => shot) });

  it('core-verification: Faint text still counts as shown', async () => {
    const r = await run(fakePage(fx('white-on-fefefe')), 'Total: $14.00', { minContrastRatio: 4.5 }, true);
    // matcher result for .not: pass true means the assertion FAILS (text is shown)
    expect(r.pass).toBe(true);
    expect(r.message()).toMatch(/NOT to find text/);
    const low = await run(fakePage(fx('total-usd')), 'Total: $14.00', { minConfidence: 99.9 }, true);
    expect(low.pass).toBe(true);
  }, 90_000);

  it('core-verification: Hidden element passes absence', async () => {
    const hidden = {
      // what Playwright does for a missing or hidden element: the screenshot waits, then times out
      screenshot: vi.fn(async (o?: { timeout?: number }) => {
        await new Promise((r) => setTimeout(r, Math.min(o?.timeout ?? 60_000, 3_000)));
        throw new Error('locator.screenshot: Timeout exceeded');
      }),
      innerText: vi.fn(async () => ''),
    };
    const t0 = Date.now();
    const r = await run(hidden, 'x', { timeout: 500 }, true);
    expect(r.pass).toBe(false); // not found, which is what .not wants
    expect(Date.now() - t0).toBeLessThan(4_000);
    expect(hidden.screenshot).toHaveBeenCalledWith(expect.objectContaining({ timeout: expect.any(Number) }));
  }, 30_000);
});

describe('language data', () => {
  it('core-verification: Missing traineddata', async () => {
    const empty = fs.mkdtempSync(path.join(dir, 'lang-'));
    await expect(verifyText({ image: fx('total-usd'), expected: 'x', options: { lang: 'jpn', langPath: empty } })).rejects.toThrow(/RenderCheck:.*jpn.*lang-/s);
  }, 60_000);
});

describe('output', () => {
  it('core-verification: Large output through a pipe', async () => {
    // many generator chunks give a long report, so stdout has to be a real pipe to see the cut
    const big = path.join(dir, 'big.png');
    fs.writeFileSync(big, simplePng({ before: Array.from({ length: 3000 }, (_, i) => textChunk(i % 2 ? 'prompt' : `workflow${i}`, comfyPrompt())) }));
    const env = { ...process.env, RENDERCHECK_NO_USAGE_LOG: '1' };
    // Direct to a file, nothing can be cut: this is the size the report really has.
    const file = path.join(dir, 'out.json');
    const fd = fs.openSync(file, 'w');
    spawnSync(command[0], [command[1], 'provenance', big, '--json'], { env, timeout: 120_000, stdio: ['ignore', fd, 'ignore'] });
    fs.closeSync(fd);
    const direct = fs.statSync(file).size;
    expect(direct).toBeGreaterThan(65_536);

    // Through a real pipe whose reader is slow to start. A process that ends right after writing
    // leaves everything beyond the pipe buffer behind; one that drains waits for the reader.
    const piped = await new Promise<number>((resolve, reject) => {
      const child = spawn(command[0], [command[1], 'provenance', big, '--json'], { env, stdio: ['ignore', 'pipe', 'ignore'] });
      let n = 0;
      child.stdout.pause();
      child.on('error', reject);
      child.stdout.on('data', (d: Buffer) => (n += d.length));
      child.on('close', () => resolve(n));
      setTimeout(() => child.stdout.resume(), 1500);
    });
    expect(piped).toBe(direct);
  }, 240_000);
});
