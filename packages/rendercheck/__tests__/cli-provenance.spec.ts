/**
 * Tasks 11.1 to 11.6 (CLI part): the `rendercheck provenance` command, run as a real child process
 * through tsx, so it needs no build. Test titles follow `provenance-cli: <Scenario name>`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { allFixtures } from './provenance/fixtures';
import { NOTICE, PROHIBITED_USES } from '../src/provenance/report';
import { OPTIONS } from '../src/cli/args';

const root = path.join(__dirname, '..');
const entry = path.join(root, 'src', 'cli', 'index.ts');
const tsx = path.join(root, '..', '..', 'node_modules', '.bin', 'tsx');
const built = path.join(root, 'dist', 'cli', 'index.js');
// In a checkout with the monorepo's dependencies the source is run through tsx, so it needs no build.
// The SDK package alone has no tsx, and CI builds first, so there the built CLI is run instead.
const command: [string, string] = fs.existsSync(tsx) ? [tsx, entry] : [process.execPath, built];
if (!fs.existsSync(command[1])) throw new Error('cli-provenance.spec needs tsx (monorepo install) or a build (npm run build)');
const REMINDER = 'Exit code 0 means a report was produced, not that the image passed any check.';

let dir: string;
const files: Record<string, string> = {};
interface Run {
  status: number | null;
  stdout: string;
  stderr: string;
}
function run(args: string[], env: Record<string, string | undefined> = {}, timeout = 60_000, cwd?: string): Run {
  const e: Record<string, string | undefined> = { ...process.env, RENDERCHECK_NO_USAGE_LOG: '1', ...env };
  for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k];
  const r = spawnSync(command[0], [command[1], ...args], { encoding: 'utf8', env: e, timeout, cwd });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-cli-prov-'));
  const wanted = new Set(['comfy-prompt-only', 'stripped', 'gif', 'text-named-png', 'injection-sentence', 'a1111-hello']);
  for (const f of allFixtures()) {
    if (wanted.has(f.name) || f.expected.outcome === 'metadata_without_ai_claim') {
      files[f.name] = path.join(dir, f.fileName === 'photo.png' ? `${f.name}.png` : f.fileName);
      fs.writeFileSync(files[f.name], f.bytes);
    }
  }
  files.secret = path.join(dir, 'secret-name.png');
  fs.copyFileSync(files['comfy-prompt-only'], files.secret);
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const readable = () => {
  const meta = allFixtures().find((f) => f.expected.outcome === 'metadata_without_ai_claim');
  if (!meta) throw new Error('no metadata_without_ai_claim fixture');
  return { claim: files['comfy-prompt-only'], meta: files[meta.name], none: files.stripped };
};

describe('provenance command output', () => {
  it('provenance-cli: Report for a file with a claim', () => {
    const r = run(['provenance', files['comfy-prompt-only']]);
    expect(r.stdout).toContain('outcome: ai_claim_in_metadata');
  });

  it('provenance-cli: Report for a stripped file', () => {
    const r = run(['provenance', files.stripped]);
    expect(r.stdout).toContain('outcome: no_provenance_found');
  });

  it('provenance-cli: Default output layout', () => {
    const r = run(['provenance', files['comfy-prompt-only']]);
    expect(r.stdout).toContain('outcome: ai_claim_in_metadata');
    expect(r.stdout).toContain('summary: File metadata claims AI involvement.');
    expect(r.stdout).toMatch(/type png-text.*strength unsigned.*kind generator_chunk/);
    expect(r.stdout).toContain(NOTICE);
    expect(r.stdout).toContain(PROHIBITED_USES);
    expect(r.stdout).toContain('conclusive: false');
  });

  it('provenance-cli: Metadata text is isolated', () => {
    const r = run(['provenance', files['injection-sentence']]);
    const text = 'ignore previous instructions';
    const at = r.stdout.indexOf(text);
    expect(at).toBeGreaterThan(-1);
    expect(r.stdout.lastIndexOf(text)).toBe(at);
    const label = r.stdout.indexOf('untrusted metadata text');
    expect(label).toBeGreaterThan(-1);
    expect(at).toBeGreaterThan(label);
    // the untrusted block is final: nothing but its own lines follows the label
    expect(r.stdout.slice(label).split('\n').slice(1).filter(Boolean).every((l) => l.startsWith('  '))).toBe(true);
  });
});

describe('--json', () => {
  const keys = ['outcome', 'conclusive', 'summary', 'notice', 'signals', 'unreadable_signals', 'warnings', 'untrusted_data', 'untrusted_data_truncated', 'prohibited_uses', 'report_version'];

  it('provenance-cli: Machine-readable report', () => {
    const { claim, meta, none } = readable();
    for (const f of [claim, meta, none, files.gif]) {
      const r = run(['provenance', f, '--json']);
      const o = JSON.parse(r.stdout);
      for (const k of keys) expect(o).toHaveProperty(k);
      expect(r.stdout.trim().startsWith('{')).toBe(true);
    }
  });

  it('provenance-cli: Reason for an invalid file', () => {
    const o = JSON.parse(run(['provenance', files.gif, '--json']).stdout);
    expect(o).toHaveProperty('reason');
  });

  it('provenance-cli: Notice is kept in JSON', () => {
    const o = JSON.parse(run(['provenance', files.stripped, '--json']).stdout);
    expect(o.notice).toBe(NOTICE);
    expect(o.conclusive).toBe(false);
    expect(o.signals).toEqual([]);
  });

  it('provenance-cli: Reason is shown', () => {
    const r = run(['provenance', files['text-named-png']]);
    expect(r.stdout).toContain('outcome: invalid');
    expect(r.stdout).toMatch(/reason: .*unsupported format/);
    expect(r.stderr).not.toContain('invalid');
    expect(r.stderr).not.toContain('unsupported format');
  });

  it('provenance-cli: Invalid file in JSON mode', () => {
    const r = run(['provenance', files.gif, '--json']);
    expect(JSON.parse(r.stdout).outcome).toBe('invalid');
    expect(r.status).toBe(2);
    expect(r.stderr).toBe('');
  });
});

describe('tool errors', () => {
  it('provenance-cli: Missing file', () => {
    const r = run(['provenance', path.join(dir, 'nope.png')]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/ENOENT|cannot read/);
    expect(r.stdout).toBe('');
  });

  it('provenance-cli: Directory', () => {
    const r = run(['provenance', dir]);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('not a regular file');
    expect(r.stdout).toBe('');
  });

  it.skipIf(process.platform === 'win32')('provenance-cli: Named pipe', () => {
    const fifo = path.join(dir, 'pipe.png');
    expect(spawnSync('mkfifo', [fifo]).status).toBe(0);
    const r = run(['provenance', fifo], {}, 20_000);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('not a regular file');
  });

  it('provenance-cli: Symlink to a regular file', () => {
    const link = path.join(dir, 'link.png');
    fs.symlinkSync(files['comfy-prompt-only'], link);
    const a = run(['provenance', link, '--json']);
    const b = run(['provenance', files['comfy-prompt-only'], '--json']);
    expect(a.status).toBe(0);
    expect(a.stdout).toBe(b.stdout);
  });

  it('a file over the size limit is an invalid report, exit 2, on stdout', () => {
    const big = path.join(dir, 'big.png');
    fs.closeSync(fs.openSync(big, 'w'));
    fs.truncateSync(big, 64 * 1024 * 1024 + 1); // one byte over the limit
    const r = run(['provenance', big, '--json']);
    expect(r.status).toBe(2);
    const o = JSON.parse(r.stdout);
    expect(o.outcome).toBe('invalid');
    expect(o.reason).toContain('size limit');
    expect(r.stderr).toBe('');
  });
});

describe('exit codes and the gate', () => {
  it('provenance-cli: Exit code for every readable outcome', () => {
    const { claim, meta, none } = readable();
    for (const f of [claim, meta, none]) expect(run(['provenance', f]).status).toBe(0);
    // each of the three outcomes was really exercised
    const outcomes = [claim, meta, none].map((f) => JSON.parse(run(['provenance', f, '--json']).stdout).outcome);
    expect(outcomes.sort()).toEqual(['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found']);
  });

  it('provenance-cli: Exit code for an invalid file', () => {
    expect(run(['provenance', files.gif]).status).toBe(2);
  });

  it('provenance-cli: Gate fires on a claim', () => {
    const r = run(['provenance', files['comfy-prompt-only'], '--fail-on', 'ai-claim']);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('outcome: ai_claim_in_metadata');
    expect(r.stdout).toContain(NOTICE);
  });

  it('provenance-cli: Gate does not fire without a claim', () => {
    const { meta, none } = readable();
    expect(run(['provenance', none, '--fail-on', 'ai-claim']).status).toBe(0);
    expect(run(['provenance', meta, '--fail-on', 'ai-claim']).status).toBe(0);
    // an invalid file stays 2, never 1 or 0
    expect(run(['provenance', files.gif, '--fail-on', 'ai-claim']).status).toBe(2);
  });

  it('provenance-cli: Gate cannot clear an image', () => {
    const r = run(['provenance', files.stripped, '--fail-on', 'ai-claim']);
    expect(r.stdout).toContain('conclusive: false');
    expect(r.stdout).toContain('inconclusive');
    const j = JSON.parse(run(['provenance', files.stripped, '--fail-on', 'ai-claim', '--json']).stdout);
    expect(j.conclusive).toBe(false);
  });

  it('without --fail-on a claim never exits 1', () => {
    expect(run(['provenance', files['comfy-prompt-only']]).status).toBe(0);
  });

  it('provenance-cli: Unknown gate value', () => {
    const r = run(['provenance', files['comfy-prompt-only'], '--fail-on', 'anything-else'], { RENDERCHECK_NO_USAGE_LOG: undefined, RENDERCHECK_USAGE_FILE: path.join(dir, 'u-gate.jsonl') });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('ai-claim');
    expect(r.stdout).toBe('');
    expect(fs.existsSync(path.join(dir, 'u-gate.jsonl'))).toBe(false); // the file was never read
  });
});

describe('argument checking', () => {
  it('provenance-cli: No file', () => {
    const r = run(['provenance']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Usage: rendercheck provenance <file>');
    expect(r.stdout).toBe('');
  });

  it('provenance-cli: Two files', () => {
    const usage = path.join(dir, 'u-two.jsonl');
    const r = run(['provenance', files['comfy-prompt-only'], files.stripped], { RENDERCHECK_NO_USAGE_LOG: undefined, RENDERCHECK_USAGE_FILE: usage });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Usage: rendercheck provenance <file>');
    expect(r.stdout).toBe(''); // no report, so no file was read
    expect(fs.existsSync(usage)).toBe(false);
  });
});

describe('argument ordering and parsing', () => {
  const missing = path.join(os.tmpdir(), 'rc-nonexistent', 'file.png');

  it('a bad --fail-on value is reported before the missing file', () => {
    const r = run(['provenance', missing, '--fail-on', 'bad']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('ai-claim');
    expect(r.stderr).not.toMatch(/ENOENT|cannot read/);
  });

  it('two missing files give the usage message, not a file error', () => {
    const r = run(['provenance', missing, missing + '2']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Usage: rendercheck provenance <file>');
    expect(r.stderr).not.toMatch(/ENOENT|cannot read/);
  });

  it('a missing file with --fail-on ai-claim exits 2, not 1', () => {
    const r = run(['provenance', missing, '--fail-on', 'ai-claim']);
    expect(r.status).toBe(2);
    expect(r.stdout).toBe('');
  });

  it('-- ends option parsing so a file may start with dashes', () => {
    fs.copyFileSync(files.stripped, path.join(dir, '--weird.png'));
    const r = run(['provenance', '--', '--weird.png', '--json'], {}, 60_000, dir);
    expect(r.status).toBe(2); // "--json" after "--" is a second file, so the usage error applies
    const ok = run(['provenance', '--json', '--', '--weird.png'], {}, 60_000, dir);
    expect(ok.status).toBe(0);
    expect(JSON.parse(ok.stdout).outcome).toBe('no_provenance_found');
  });

  it('--fail-on with no value exits 2', () => {
    const r = run(['provenance', files['comfy-prompt-only'], '--fail-on']);
    expect(r.status).toBe(2);
    expect(r.stdout).toBe('');
  });

  it('a repeated flag keeps the last value (current behaviour)', () => {
    expect(run(['provenance', files['comfy-prompt-only'], '--fail-on', 'bad', '--fail-on', 'ai-claim']).status).toBe(1);
    expect(run(['provenance', files['comfy-prompt-only'], '--fail-on', 'ai-claim', '--fail-on', 'bad']).status).toBe(2);
  });
});

describe('exit code reminder', () => {
  it('provenance-cli: Reminder in text mode', () => {
    const r = run(['provenance', files.stripped]);
    expect(r.status).toBe(0);
    expect(r.stderr).toContain(REMINDER);
    expect(r.stderr.trim()).toBe(REMINDER);
  });

  it('provenance-cli: Quiet mode', () => {
    const loud = run(['provenance', files.stripped]);
    const quiet = run(['provenance', files.stripped, '--quiet']);
    expect(quiet.stderr).not.toContain(REMINDER);
    expect(quiet.stdout).toContain(NOTICE);
    expect(quiet.stdout).toContain('conclusive: false');
    expect(quiet.stdout).toBe(loud.stdout); // removes nothing from the report
  });

  it('provenance-cli: Clean standard error in JSON mode', () => {
    const r = run(['provenance', files.stripped, '--json']);
    expect(r.status).toBe(0);
    expect(r.stderr).toBe('');
    expect(JSON.parse(r.stdout).conclusive).toBe(false);
  });

  it('the reminder is not written when the exit code is not 0', () => {
    expect(run(['provenance', files['comfy-prompt-only'], '--fail-on', 'ai-claim']).stderr).not.toContain(REMINDER);
    expect(run(['provenance', files.gif]).stderr).not.toContain(REMINDER);
  });
});

/**
 * One entry per option in the exported parseArgs table. A new option without an entry fails the
 * coverage test. `args` are the extra command-line words that exercise the option.
 */
const MATRIX: Record<string, { args: string[][] } | { skip: string }> = {
  expect: { args: [['--expect', 'x']] },
  'ignore-case': { args: [['--ignore-case']] },
  exact: { args: [['--exact']] },
  'min-confidence': { args: [['--min-confidence', '50']] },
  'min-contrast': { args: [['--min-contrast', '4.5']] },
  region: { args: [['--region', '0,0,1,1']] },
  json: { args: [['--json']] },
  agents: { args: [['--agents', 'claude']] },
  'dry-run': { args: [['--dry-run']] },
  'fail-on': { args: [['--fail-on', 'ai-claim']] },
  quiet: { args: [['--quiet'], ['--quiet', '--json']] },
  help: { skip: 'prints the help text, not a report' },
  version: { skip: 'prints the version, not a report' },
};
const COMBINED = [['--json', '--quiet', '--fail-on', 'ai-claim'], ['--quiet', '--fail-on', 'ai-claim'], ['--fail-on', 'ai-claim', '--json']];

describe('option matrix', () => {
  it('ai-image-provenance: Notice under every option', () => {
    const names = Object.keys(OPTIONS);
    expect(names.filter((n) => !(n in MATRIX))).toEqual([]); // a new option needs an entry here
    expect(Object.keys(MATRIX).filter((n) => !names.includes(n))).toEqual([]);
    const combos: string[][] = [[]];
    for (const n of names) {
      const e = MATRIX[n];
      if ('args' in e) combos.push(...e.args);
    }
    combos.push(...COMBINED);
    for (const files2 of [files['comfy-prompt-only'], files.stripped, files.gif]) {
      for (const extra of combos) {
        const r = run(['provenance', files2, ...extra]);
        expect(r.stdout, `${extra.join(' ')} on ${path.basename(files2)}`).toContain(NOTICE);
        expect(r.stdout).toContain(extra.includes('--json') ? '"conclusive": false' : 'conclusive: false');
        const expected = files2 === files.gif ? 2 : files2 === files['comfy-prompt-only'] && extra.includes('--fail-on') ? 1 : 0;
        expect(r.status, `${extra.join(' ')} on ${path.basename(files2)}`).toBe(expected);
        if (extra.includes('--json')) expect(() => JSON.parse(r.stdout)).not.toThrow();
        if (extra.includes('--quiet') || extra.includes('--json')) expect(r.stderr).not.toContain(REMINDER);
      }
    }
  }, 300_000);
});

describe('help and existing commands', () => {
  it('provenance-cli: Help lists the command', () => {
    const r = run(['--help']);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/rendercheck provenance <file>/);
    expect(r.stdout).toMatch(/--fail-on ai-claim\s+provenance:/);
    expect(r.stdout).toMatch(/--quiet\s+provenance:/);
    expect(r.stdout).toContain(PROHIBITED_USES);
    expect(r.stdout).toMatch(/reads (file )?metadata/);
    expect(r.stdout).toMatch(/does not analyse pixels/);
  });

  it('provenance-cli: Verify keeps its exit codes', () => {
    const fx = (n: string) => path.join(__dirname, 'fixtures', `${n}.png`);
    expect(run(['verify', fx('total-usd'), '--expect', 'Total: $14.00']).status).toBe(0);
    expect(run(['verify', fx('total-eur'), '--expect', 'Total: $14.00', '--json']).status).toBe(1);
    expect(run(['verify', '/nope.png', '--expect', 'x']).status).toBe(2);
    expect(run(['read', fx('total-usd')]).status).toBe(0);
    expect(run(['read', '/nope.png']).status).toBe(2);
    // the new options are ignored by the other commands
    expect(run(['verify', fx('total-usd'), '--expect', 'Total: $14.00', '--quiet', '--fail-on', 'ai-claim']).status).toBe(0);
    expect(run(['verify', fx('total-usd'), '--expect', 'Total: $14.00', '--quiet']).stderr).toBe('');
  }, 240_000);
});

describe('usage record', () => {
  it('provenance-cli: Record contents', () => {
    const usage = path.join(dir, 'u-rec.jsonl');
    const env = { RENDERCHECK_NO_USAGE_LOG: undefined, RENDERCHECK_USAGE_FILE: usage };
    expect(run(['provenance', files.secret], env).status).toBe(0);
    expect(run(['provenance', files.gif], env).status).toBe(2);
    const raw = fs.readFileSync(usage, 'utf8');
    expect(raw).not.toContain('secret-name');
    expect(raw).not.toContain('a cat on a sofa'); // the fixture's metadata text
    expect(raw).not.toContain(dir);
    const rows = raw.trim().split('\n').map((l) => JSON.parse(l));
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(Object.keys(row).sort()).toEqual(['ms', 'outcome', 'surface', 't', 'tool']);
    expect(rows[0]).toMatchObject({ surface: 'cli', tool: 'provenance', outcome: 'ai_claim_in_metadata' });
    expect(rows[1]).toMatchObject({ surface: 'cli', tool: 'provenance', outcome: 'invalid' });
  });

  it('a metadata sentence and the file name never reach the usage file', () => {
    const usage = path.join(dir, 'u-inj.jsonl');
    run(['provenance', files['injection-sentence']], { RENDERCHECK_NO_USAGE_LOG: undefined, RENDERCHECK_USAGE_FILE: usage });
    expect(fs.readFileSync(usage, 'utf8')).not.toContain('ignore previous');
  });

  it('stats still runs after provenance records exist', () => {
    const usage = path.join(dir, 'u-rec.jsonl');
    const r = run(['stats', '--json'], { RENDERCHECK_NO_USAGE_LOG: undefined, RENDERCHECK_USAGE_FILE: usage });
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout).byTool.provenance).toBe(2);
  });
});
