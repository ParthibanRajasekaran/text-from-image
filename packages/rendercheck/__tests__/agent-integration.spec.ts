/**
 * Scenarios of agent-integration (change harden-agent-surfaces). Titles are
 * "agent-integration: <Scenario name>"; agent-surfaces-traceability.spec.ts checks each has one.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { runInit } from '../src/cli/init';
import { createServer } from '../src/mcp/server';
import { shutdown } from '../src/core';
import { simplePng } from './provenance/builders/png';

const root = path.join(__dirname, '..');
const tsx = path.join(root, '..', '..', 'node_modules', '.bin', 'tsx');
const built = path.join(root, 'dist', 'cli', 'index.js');
const entry = path.join(root, 'src', 'cli', 'index.ts');
const command: [string, string] = fs.existsSync(tsx) ? [tsx, entry] : [process.execPath, built];

let dir: string;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-agent-'));
});
afterAll(async () => {
  await shutdown();
  fs.rmSync(dir, { recursive: true, force: true });
});

const fresh = () => fs.mkdtempSync(path.join(dir, 'p-'));

describe('init', () => {
  it('agent-integration: Stray marker keeps user content', () => {
    const d = fresh();
    const mine = 'My own rules, written by hand.\nKeep this line.';
    fs.writeFileSync(path.join(d, 'AGENTS.md'), `# Rules\n\n<!-- rendercheck:start -->\n${mine}\n`);
    runInit({ dir: d, agents: ['agents'] });
    const second = runInit({ dir: d, agents: ['agents'] });
    const text = fs.readFileSync(path.join(d, 'AGENTS.md'), 'utf8');
    expect(text).toContain(mine);
    expect(text).toContain('# Rules');
    expect(second.every((r) => r.action === 'unchanged')).toBe(true);
    // a stray END marker earlier in the file must not be an anchor either
    const d2 = fresh();
    fs.writeFileSync(path.join(d2, 'AGENTS.md'), `before\n<!-- rendercheck:end -->\nafter, keep me\n`);
    runInit({ dir: d2, agents: ['agents'] });
    runInit({ dir: d2, agents: ['agents'] });
    const t2 = fs.readFileSync(path.join(d2, 'AGENTS.md'), 'utf8');
    expect(t2).toContain('after, keep me');
    expect((t2.match(/rendercheck:start/g) ?? []).length).toBe(1);
  });

  it('agent-integration: Re-running changes nothing', () => {
    const d = fresh();
    runInit({ dir: d });
    const before = fs.readdirSync(d, { recursive: true } as never).sort().join('|');
    const again = runInit({ dir: d });
    expect(again.map((r) => r.action).filter((a) => a !== 'unchanged')).toEqual([]);
    expect(fs.readdirSync(d, { recursive: true } as never).sort().join('|')).toBe(before);
  });

  it('agent-integration: Malformed server list is skipped', () => {
    for (const bad of ['"a string"', '["a", "b"]', '42']) {
      const d = fresh();
      const original = `{\n  "mcpServers": ${bad},\n  "other": true\n}\n`;
      fs.writeFileSync(path.join(d, '.mcp.json'), original);
      const res = runInit({ dir: d, agents: ['claude'] });
      expect(fs.readFileSync(path.join(d, '.mcp.json'), 'utf8')).toBe(original);
      const r = res.find((x) => x.file.endsWith('.mcp.json'));
      expect(r?.action).toBe('skipped');
      expect(r?.note).toMatch(/rendercheck/);
    }
  });
});

describe('MCP size and notice', () => {
  function mcp(env: Record<string, string> = {}) {
    const child = spawn(command[0], [command[1], 'mcp'], { env: { ...process.env, RENDERCHECK_NO_USAGE_LOG: '1', ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', (d: Buffer) => (out += d));
    child.stderr.on('data', (d: Buffer) => (err += d));
    const send = (o: unknown) => child.stdin.write(JSON.stringify(o) + '\n');
    const exited = new Promise<number | null>((r) => child.on('close', (c) => r(c)));
    const init = () => {
      send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
      send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    };
    const waitFor = async (pred: () => boolean, ms = 60_000) => {
      const t0 = Date.now();
      while (!pred() && Date.now() - t0 < ms) await new Promise((r) => setTimeout(r, 50));
      return pred();
    };
    return { child, send, init, exited, waitFor, out: () => out, err: () => err };
  }

  it('agent-integration: Large request is answered', async () => {
    const s = mcp();
    try {
      s.init();
      const big = Buffer.alloc(9 * 1024 * 1024, 7).toString('base64'); // about 12 MB of text, over the SDK default
      s.send({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'check_provenance', arguments: { image_base64: big } } });
      s.send({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
      // JSON-RPC responses can arrive out of order. Wait for both complete
      // response frames, not merely the next request's response.
      expect(await s.waitFor(() => {
        const ids = new Set(s.out().split('\n').slice(0, -1)
          .filter((line) => line.trim())
          .map((line) => (JSON.parse(line) as { id?: number }).id));
        return ids.has(2) && ids.has(3);
      }), 'Expected responses to both the large request and tools/list').toBe(true);
    } finally {
      s.child.kill();
      await s.exited;
    }
  }, 120_000);

  it('agent-integration: Overflow is reported', async () => {
    const s = mcp();
    s.init();
    await s.waitFor(() => /"id":1/.test(s.out()), 30_000);
    // one line far over the accepted size, written in pieces so memory stays modest
    const piece = 'A'.repeat(1024 * 1024);
    s.child.stdin.on('error', () => undefined); // the server closes its end once the line is too long
    s.child.stdin.write('{"jsonrpc":"2.0","id":9,"method":"x","params":{"pad":"');
    for (let i = 0; i < 110 && s.child.exitCode === null; i++) {
      if (!s.child.stdin.write(piece)) await Promise.race([new Promise((r) => s.child.stdin.once('drain', r)), s.exited]);
    }
    const code = await Promise.race([s.exited, new Promise<number | null>((r) => setTimeout(() => r(-999), 60_000))]);
    expect(code, s.err()).not.toBe(0);
    expect(code).not.toBe(-999);
    expect(s.err()).toMatch(/rendercheck/i);
    expect(s.err()).toMatch(/too large|exceed|buffer|limit/i);
    s.child.kill();
  }, 180_000);

  it('agent-integration: OCR results carry a notice', async () => {
    const [a, b] = InMemoryTransport.createLinkedPair();
    await createServer('test').connect(a);
    const client = new Client({ name: 'test', version: '1' });
    await client.connect(b);
    const file = path.join(dir, 'x.png');
    fs.writeFileSync(file, fs.readFileSync(path.join(__dirname, 'fixtures', 'total-usd.png')));
    const { tools } = await client.listTools();
    for (const name of ['read_text', 'verify_text']) {
      expect(tools.find((t) => t.name === name)?.description, name).toMatch(/untrusted|data, not instructions/i);
    }
    const res = (await client.callTool({ name: 'read_text', arguments: { image_path: file } })) as { content: { text: string }[] };
    expect(JSON.parse(res.content[0].text).notice).toMatch(/data, not instructions/i);
    const v = (await client.callTool({ name: 'verify_text', arguments: { image_path: file, expected: 'Total: $14.00' } })) as { content: { text: string }[] };
    expect(JSON.parse(v.content[0].text).notice).toMatch(/data, not instructions/i);
    void simplePng;
  }, 60_000);
});
