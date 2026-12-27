/**
 * Task 5.1 of the add-report-schemas change: STABILITY.md ships with the package, the README links
 * it, it names the stable and the not promised surfaces, says how a removal is announced, and makes
 * no claim the project cannot back. Titles follow `provenance-report-schemas: <Scenario name>`.
 */
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from '../../src/mcp/server';
import * as provenance from '../../src/provenance';
import fs from 'node:fs';
import path from 'node:path';
import { PACKAGE_ROOT, SCHEMA_NAMES, readSchemaText, tarballFiles } from './helpers/schemas';
import { bannedIn } from './helpers/wording';

const policy = fs.readFileSync(path.join(PACKAGE_ROOT, 'STABILITY.md'), 'utf8');
const readme = fs.readFileSync(path.join(PACKAGE_ROOT, 'README.md'), 'utf8');

/** The text under one `## ` heading, up to the next one. */
function section(text: string, title: RegExp): string {
  const parts = text.split(/^## /m).slice(1);
  const found = parts.find((p) => title.test(p.split('\n')[0]));
  if (!found) throw new Error(`no section matching ${title}`);
  return found;
}

const EM_DASH = String.fromCharCode(0x2014);
/** Wording the project cannot back, on top of the banned words of the report text. */
const UNBACKED = /\b(first|only|real|authentic|verified|SLA|uptime|enterprise[- ]grade|production[- ]grade|guarantee[sd]?|bulletproof)\b/i;
const SITE_COPY_CHECK = [/AI[- ](powered|driven|OCR)/i, /\bAI (model|fallback)\b/i, /\b\d{2}(-\d{2})?%\+?\s+accura/i, /\b(SOC ?2|ISO ?27001|HIPAA|GDPR)[- ](compliant|certified)\b/i];

/** Everything wrong with a text, as short labels. */
function copyProblems(text: string): string[] {
  const out: string[] = [];
  if (text.includes(EM_DASH)) out.push('em dash');
  for (const w of bannedIn(text)) out.push(`banned word: ${w}`);
  const m = UNBACKED.exec(text);
  if (m) out.push(`unbacked word: ${m[0]}`);
  for (const re of SITE_COPY_CHECK) if (re.test(text)) out.push(`site copy pattern: ${re}`);
  return out;
}

describe('stability policy', () => {
  it('provenance-report-schemas: Policy ships and is linked', () => {
    expect(tarballFiles()).toContain('STABILITY.md');
    expect(readme).toMatch(/\]\(https:\/\/github\.com\/ParthibanRajasekaran\/text-from-image\/blob\/main\/packages\/rendercheck\/STABILITY\.md\)/);
  });

  it('provenance-report-schemas: Policy covers the stable surfaces', () => {
    const stable = section(policy, /^what is stable/i);
    for (const surface of ['JSON field names', 'enum values', 'exit codes', 'CLI flags', 'MCP tool names', 'input fields', 'library exports']) {
      expect(stable.toLowerCase(), `stable: ${surface}`).toContain(surface.toLowerCase());
    }
    const notPromised = section(policy, /^what is not promised/i);
    for (const surface of ['text output', 'summary', 'notice', 'prohibited_uses']) {
      expect(notPromised.toLowerCase(), `not promised: ${surface}`).toContain(surface.toLowerCase());
    }
    // the schema files are named, and so are the report_version rules
    for (const name of SCHEMA_NAMES) expect(policy).toContain(`${name === 'report' ? 'provenance-report' : name === 'comparison' ? 'provenance-comparison' : 'provenance-folder-comparison'}.v1.schema.json`);
    expect(policy).toContain('report_version');
  });

  it('provenance-report-schemas: Policy states how a removal is announced', () => {
    const removal = section(policy, /^how a removal is announced/i);
    expect(removal).toContain('CHANGELOG');
    expect(removal).toContain('Breaking');
    expect(removal).toContain('report_version');
    const caveat = section(policy, /^version 0\.x/i);
    expect(caveat).toContain('0.x');
    expect(caveat).toContain('1.0');
    expect(caveat).toContain('minor');
  });

  it('provenance-report-schemas: Policy makes no unbacked claim', () => {
    expect(copyProblems(policy)).toEqual([]);
    for (const name of SCHEMA_NAMES) expect(copyProblems(readSchemaText(name)), `schema ${name}`).toEqual([]);
    // the scan catches what it is there to catch
    expect(copyProblems(`${policy}\nWe are ${EM_DASH} enterprise-grade.`)).toEqual(expect.arrayContaining(['em dash', 'unbacked word: enterprise-grade']));
    expect(copyProblems('This is verified.')).toEqual(expect.arrayContaining(['banned word: verified']));
    expect(copyProblems('Only the first release.')).toEqual(expect.arrayContaining(['unbacked word: Only']));
  });
});

/** The backticked names in the first bullet of the stable list that starts with `label`. */
function bullet(label: string): string {
  const stable = section(policy, /^what is stable/i);
  const start = stable.indexOf(`**${label}`);
  if (start < 0) throw new Error(`no bullet ${label}`);
  const rest = stable.slice(start + 2);
  const end = rest.indexOf('\n- **');
  return end < 0 ? rest : rest.slice(0, end);
}

describe('the policy is backed by the code', () => {
  it('the usage text lists the flags and gate values the policy names', () => {
    const entry = path.join(PACKAGE_ROOT, 'src', 'cli', 'index.ts');
    const tsx = path.join(PACKAGE_ROOT, '..', '..', 'node_modules', '.bin', 'tsx');
    const built = path.join(PACKAGE_ROOT, 'dist', 'cli', 'index.js');
    const cmd: [string, string] = fs.existsSync(tsx) ? [tsx, entry] : [process.execPath, built];
    const help = spawnSync(cmd[0], [cmd[1], '--help'], { encoding: 'utf8', env: { ...process.env, RENDERCHECK_NO_USAGE_LOG: '1' } }).stdout;
    const lines = help.split('\n');
    const single = lines.find((l) => l.includes('rendercheck provenance <file>'));
    const diff = lines.find((l) => l.includes('rendercheck provenance diff'));
    expect(single, 'usage line of provenance').toBeTruthy();
    expect(diff, 'usage line of provenance diff').toBeTruthy();
    for (const flag of ['--json', '--quiet', '--fail-on ai-claim']) expect(single, flag).toContain(flag);
    for (const flag of ['--json', '--quiet', '--fail-on lost|changed']) expect(diff, flag).toContain(flag);
    // and the policy names the same flags
    const flags = bullet('CLI flags');
    for (const f of ['--json', '--quiet', '--fail-on', 'ai-claim', 'lost', 'changed']) expect(flags, f).toContain(f);
  });

  it('the MCP tools list the input fields the policy names', async () => {
    const [a, b] = InMemoryTransport.createLinkedPair();
    await createServer('test').connect(a);
    const client = new Client({ name: 'test', version: '1' });
    await client.connect(b);
    const tools = (await client.listTools()).tools;
    const fieldsOf = (name: string) => Object.keys((tools.find((t) => t.name === name)?.inputSchema.properties ?? {}) as object).sort();
    const named = bullet('MCP tool names');
    const expected: Record<string, string[]> = {
      check_provenance: ['image_base64', 'image_path'],
      compare_provenance: ['original_base64', 'original_path', 'processed_base64', 'processed_path'],
    };
    for (const [tool, fields] of Object.entries(expected)) {
      expect(named, tool).toContain(`\`${tool}\``);
      expect(fieldsOf(tool), tool).toEqual(fields);
      for (const f of fields) expect(named, f).toContain(`\`${f}\``);
    }
  });

  it('the provenance import path exports the names the policy lists', () => {
    const names = ['checkProvenance', 'compareReports', 'loadFile', 'loadBase64', 'REPORT_VERSION', 'NOTICE', 'PROHIBITED_USES'];
    const listed = bullet('Library exports');
    for (const n of names) {
      expect(listed, `policy lists ${n}`).toContain(`\`${n}\``);
      expect((provenance as Record<string, unknown>)[n], `export ${n}`).toBeDefined();
    }
  });
});
