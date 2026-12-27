/**
 * Task 4.1 of the add-report-schemas change: what the command line prints with `--json` (through a
 * real child process) and what the MCP tool handlers return (through a real in-memory client)
 * validates against the published schemas. Titles follow `provenance-report-schemas: <Scenario name>`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from '../../src/mcp/server';
import { checkProvenance } from '../../src/provenance';
import { allFixtures } from './fixtures';
import { HEADLINE_PAIRS, pair } from './helpers/cli';
import { explain, validate } from './helpers/schemas';

const root = path.join(__dirname, '..', '..');
const entry = path.join(root, 'src', 'cli', 'index.ts');
const tsx = path.join(root, '..', '..', 'node_modules', '.bin', 'tsx');
const built = path.join(root, 'dist', 'cli', 'index.js');
const command: [string, string] = fs.existsSync(tsx) ? [tsx, entry] : [process.execPath, built];
if (!fs.existsSync(command[1])) throw new Error('schemas-surfaces.spec needs tsx (monorepo install) or a build (npm run build)');

function cli(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const env = { ...process.env, RENDERCHECK_NO_USAGE_LOG: '1' };
  const r = spawnSync(command[0], [command[1], ...args], { encoding: 'utf8', env, timeout: 60_000 });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

let dir: string;
/** One file for each outcome of the reader, named by the outcome it must produce. */
const outcomeFiles: Record<string, string> = {};
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-schema-surfaces-'));
  for (const f of allFixtures()) {
    const outcome = checkProvenance(f.bytes).outcome;
    if (outcomeFiles[outcome]) continue;
    outcomeFiles[outcome] = path.join(dir, `${outcome}.bin`);
    fs.writeFileSync(outcomeFiles[outcome], f.bytes);
  }
  for (const [headline, name] of Object.entries(HEADLINE_PAIRS)) {
    fs.writeFileSync(path.join(dir, `${headline}-original.png`), pair(name).original);
    fs.writeFileSync(path.join(dir, `${headline}-processed.png`), pair(name).processed);
  }
  // a folder with a pair, an unusable pair, an unmatched file and a skipped file
  for (const side of ['original', 'processed']) fs.mkdirSync(path.join(dir, 'folder', side), { recursive: true });
  fs.writeFileSync(path.join(dir, 'folder', 'original', 'a.png'), pair('claim-removed').original);
  fs.writeFileSync(path.join(dir, 'folder', 'processed', 'a.png'), pair('claim-removed').processed);
  fs.writeFileSync(path.join(dir, 'folder', 'original', 'b.png'), pair('same-claim').original);
  fs.writeFileSync(path.join(dir, 'folder', 'processed', 'b.png'), new Uint8Array(0));
  fs.writeFileSync(path.join(dir, 'folder', 'original', 'c.png'), pair('same-claim').original);
  fs.writeFileSync(path.join(dir, 'folder', 'original', 'notes.txt'), 'text');
}, 120_000);
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

type Raw = { content: { type: string; text: string }[]; structuredContent?: unknown; isError?: boolean };
async function connect(): Promise<Client> {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await createServer('test').connect(a);
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(b);
  return client;
}

describe('surfaces', () => {
  it('provenance-report-schemas: CLI and MCP output validate', async () => {
    expect(Object.keys(outcomeFiles).sort()).toEqual(['ai_claim_in_metadata', 'invalid', 'metadata_without_ai_claim', 'no_provenance_found']);
    const client = await connect();
    const seen: string[] = [];

    // the provenance report: CLI --json and the check_provenance tool, for each outcome
    for (const [outcome, file] of Object.entries(outcomeFiles)) {
      const out = cli(['provenance', file, '--json']);
      const parsed = JSON.parse(out.stdout);
      const v = validate('report', parsed);
      expect(v.ok, `cli ${outcome}: ${explain(v)}`).toBe(true);
      expect(parsed.outcome).toBe(outcome);
      const res = (await client.callTool({ name: 'check_provenance', arguments: { image_path: file } })) as Raw;
      const mcp = JSON.parse(res.content[0].text);
      const vm = validate('report', mcp);
      expect(vm.ok, `mcp ${outcome}: ${explain(vm)}`).toBe(true);
      expect(mcp.outcome).toBe(outcome);
      seen.push(`report:${outcome}`);
    }

    // the single comparison: CLI diff --json and the compare_provenance tool, for each headline
    for (const headline of Object.keys(HEADLINE_PAIRS)) {
      const a = path.join(dir, `${headline}-original.png`);
      const b = path.join(dir, `${headline}-processed.png`);
      const parsed = JSON.parse(cli(['provenance', 'diff', a, b, '--json']).stdout);
      const v = validate('comparison', parsed);
      expect(v.ok, `cli ${headline}: ${explain(v)}`).toBe(true);
      expect(parsed.headline).toBe(headline);
      const res = (await client.callTool({ name: 'compare_provenance', arguments: { original_path: a, processed_path: b } })) as Raw;
      const mcp = JSON.parse(res.content[0].text);
      const vm = validate('comparison', mcp);
      expect(vm.ok, `mcp ${headline}: ${explain(vm)}`).toBe(true);
      const vs = validate('comparison', res.structuredContent);
      expect(vs.ok, `mcp structured ${headline}: ${explain(vs)}`).toBe(true);
      expect(mcp.headline).toBe(headline);
      seen.push(`comparison:${headline}`);
    }

    // the folder comparison: CLI only, the MCP tool takes one pair
    const folder = cli(['provenance', 'diff', path.join(dir, 'folder', 'original'), path.join(dir, 'folder', 'processed'), '--json']);
    expect(folder.status).toBe(0);
    const parsed = JSON.parse(folder.stdout);
    const vf = validate('folder', parsed);
    expect(vf.ok, `cli folder: ${explain(vf)}`).toBe(true);
    expect(parsed.summary_counts).toEqual(expect.objectContaining({ lost: 1, unusable: 1, only_in_original: 1, skipped: 1 }));
    seen.push('folder');

    expect(seen).toHaveLength(9);
  }, 120_000);
});
