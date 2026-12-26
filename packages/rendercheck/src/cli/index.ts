#!/usr/bin/env node
import { parseArgs } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { loadImage, runRead, runVerify } from './run';
import { logUsage, readUsage, summarize, usageFile } from './usage';
import { shutdown } from '../core/ocr';
import { ALL_AGENTS, runInit, type Agent } from './init';
import { OPTIONS } from './args';
import { runProvenance } from './provenance';
import { PROHIBITED_USES } from '../provenance/report';
import type { Region } from '../core/types';

const HELP = `rendercheck: check what a user can actually see in a screenshot. Local OCR, offline.

Usage
  rendercheck verify <image> --expect "Total: $14.00" [options]
  rendercheck read <image> [options]
  rendercheck provenance <file> [--json] [--quiet] [--fail-on ai-claim]
                                      read AI-provenance metadata from a PNG or JPEG
  rendercheck provenance diff <original> <processed> [--json] [--quiet] [--fail-on lost|changed]
                                      did the AI claim in the original metadata survive?
                                      two files, or two folders paired by relative path
  rendercheck mcp                     start the MCP server (stdio) for AI agents
  rendercheck init [--agents claude,agents,cursor,copilot] [--dry-run]
                                      teach this repo's AI agents to use RenderCheck
  rendercheck stats                   usage on this machine (local file, never sent anywhere)

Options
  --expect <text>          text that must be visible (verify)
  --ignore-case            match upper/lower case loosely
  --exact                  region text must equal the expected text
  --min-confidence <0-100> OCR confidence required (default 80)
  --min-contrast <ratio>   WCAG contrast required, e.g. 4.5
  --region <x,y,w,h>       only look at this part of the image
  --json                   machine-readable output
  --fail-on ai-claim       provenance: exit 1 when the metadata claims AI involvement
  --fail-on lost           provenance diff: exit 1 when the AI claim is lost
  --fail-on changed        provenance diff: exit 1 when the AI claim is lost or changed
  --quiet                  provenance: hide the exit-code reminder on standard error

Exit codes: 0 pass, 1 assertion failed, 2 error (bad input, unreadable image)

provenance reads file metadata (C2PA, XMP, PNG text) and does not analyse pixels. Exit 0 means a
report was produced, not that the image passed any check. Missing metadata proves nothing.
provenance exits 2 for an unusable file or a tool error, and 1 only with --fail-on ai-claim.
provenance diff compares the metadata of an original and a processed copy. Given two folders it pairs
files by relative path and reports every pair. Exit 0 means a report was produced, not that anything
passed. It exits 2 for an unusable input or a tool error, and 1 only with --fail-on lost or changed.
${PROHIBITED_USES}
Docs: https://getrendercheck.com/rendercheck`;

function version(): string {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8')).version as string;
  } catch {
    return '0.0.0';
  }
}

function parseRegion(s?: string): Region | undefined {
  if (!s) return undefined;
  const n = s.split(',').map(Number);
  if (n.length !== 4 || n.some((x) => !Number.isFinite(x))) throw new Error('--region must be x,y,width,height (four numbers)');
  return { x: n[0], y: n[1], width: n[2], height: n[3] };
}

async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: OPTIONS,
  });
  const [cmd, file] = positionals;
  if (values.version) return console.log(version()), 0;
  if (values.help || !cmd) return console.log(HELP), cmd || values.help ? 0 : 2;

  if (cmd === 'mcp') {
    const { startStdio } = await import('../mcp/server');
    await startStdio(version());
    return -1; // keep running until the client disconnects
  }

  if (cmd === 'init') {
    const agents = values.agents ? (values.agents.split(',').map((x) => x.trim()) as Agent[]) : ALL_AGENTS;
    const bad = agents.filter((a) => !ALL_AGENTS.includes(a));
    if (bad.length) throw new Error(`Unknown agent "${bad[0]}". Choose from: ${ALL_AGENTS.join(', ')}`);
    const res = runInit({ dir: process.cwd(), agents, dryRun: values['dry-run'] });
    if (values.json) console.log(JSON.stringify(res, null, 2));
    else {
      for (const r of res) console.log(`${(values['dry-run'] ? 'would be ' : '') + r.action}`.padEnd(18) + path.relative(process.cwd(), r.file) + (r.note ? `  (${r.note})` : ''));
      if (!values['dry-run']) console.log('\nDone. Restart your agent so it picks up the MCP server.');
    }
    return 0;
  }

  if (cmd === 'provenance') {
    return runProvenance({ files: positionals.slice(1), json: values.json, quiet: values.quiet, failOn: values['fail-on'] });
  }

  if (cmd === 'stats') {
    const s = summarize(readUsage());
    if (values.json) console.log(JSON.stringify({ file: usageFile(), ...s }, null, 2));
    else {
      console.log(`Usage on this machine (${usageFile()}). Never sent anywhere.`);
      console.log(`  runs: ${s.total}  passed: ${s.passed}  failed: ${s.failed}`);
      console.log(`  by surface: ${JSON.stringify(s.bySurface)}  by tool: ${JSON.stringify(s.byTool)}`);
    }
    return 0;
  }

  if (cmd !== 'verify' && cmd !== 'read') throw new Error(`Unknown command "${cmd}". Run rendercheck --help`);
  if (!file) throw new Error(`Usage: rendercheck ${cmd} <image>`);

  const options = {
    ignoreCase: values['ignore-case'],
    exact: values.exact,
    minConfidence: values['min-confidence'] !== undefined ? Number(values['min-confidence']) : undefined,
    minContrastRatio: values['min-contrast'] !== undefined ? Number(values['min-contrast']) : undefined,
    region: parseRegion(values.region),
  };
  const image = loadImage({ path: file });
  const t0 = Date.now();

  if (cmd === 'read') {
    const r = await runRead(image, options);
    logUsage({ surface: 'cli', tool: 'read_text', ms: Date.now() - t0 });
    console.log(values.json ? JSON.stringify(r, null, 2) : r.text);
    return 0;
  }

  if (!values.expect) throw new Error('verify needs --expect "<text>"');
  const r = await runVerify(image, values.expect, options);
  logUsage({ surface: 'cli', tool: 'verify_text', pass: r.pass, failure: r.failure, ms: Date.now() - t0 });
  if (values.json) console.log(JSON.stringify(r, null, 2));
  else console.log(r.pass ? `PASS  "${r.expected}" is visible (confidence ${r.confidence}%)` : `FAIL  ${r.message}`);
  return r.pass ? 0 : 1;
}

main(process.argv.slice(2)).then(
  async (code) => {
    if (code === -1) return;
    await shutdown();
    process.exit(code);
  },
  async (e) => {
    console.error(`rendercheck: ${(e as Error).message}`);
    await shutdown().catch(() => {});
    process.exit(2);
  }
);
