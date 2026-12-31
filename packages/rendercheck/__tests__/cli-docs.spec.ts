import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { OPTIONS } from '../src/cli/args';

const root = path.join(__dirname, '..');
const entry = path.join(root, 'src', 'cli', 'index.ts');
const tsx = path.join(root, '..', '..', 'node_modules', '.bin', 'tsx');
const built = path.join(root, 'dist', 'cli', 'index.js');
const command: [string, string] = fs.existsSync(tsx) ? [tsx, entry] : [process.execPath, built];
if (!fs.existsSync(command[1])) throw new Error('cli-docs.spec needs tsx (monorepo install) or a build (npm run build)');

const cliMd = fs.readFileSync(path.join(root, 'CLI.md'), 'utf8');
const readmeMd = fs.readFileSync(path.join(root, 'README.md'), 'utf8');

function getHelp(): { status: number | null; stdout: string; stderr: string } {
  const r = spawnSync(command[0], [command[1], '--help'], {
    encoding: 'utf8',
    env: { ...process.env, RENDERCHECK_NO_USAGE_LOG: '1' },
    timeout: 30_000,
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

/** Extracts every command and subcommand shown in the Usage section of `--help`. */
function parseCommands(help: string): string[] {
  const usageMatch = help.match(/Usage\r?\n([\s\S]*?)\r?\n\r?\nOptions/);
  if (!usageMatch) throw new Error('Could not find Usage section in rendercheck --help output');
  const cmds = new Set<string>();
  for (const line of usageMatch[1].split(/\r?\n/)) {
    const syntax = line.trim().split(/\s{2,}/)[0];
    const m = syntax.match(/^rendercheck\s+([a-z][a-z0-9-]*)(?:\s+([a-z][a-z0-9-]*))?/);
    if (!m) continue;
    cmds.add(m[1]);
    if (m[2]) cmds.add(`${m[1]} ${m[2]}`);
  }
  return [...cmds];
}

/** Extracts every `--flag` printed in `--help`. */
function parseFlags(help: string): string[] {
  return [...new Set(help.match(/--[a-z][a-z0-9-]*/g) ?? [])];
}

/** Extracts every `--fail-on` value printed in `--help`. */
function parseFailOnValues(help: string): string[] {
  const values = new Set<string>();
  for (const m of help.matchAll(/--fail-on\s+([a-z0-9-|]+)/g)) {
    for (const v of m[1].split('|')) values.add(v);
  }
  return [...values];
}

describe('CLI.md reference coverage', () => {
  it('documents every command and subcommand printed by --help', () => {
    const help = getHelp();
    expect(help.status).toBe(0);
    const commands = parseCommands(help.stdout);
    expect(commands.length).toBeGreaterThan(0);
    const missing = commands.filter((cmd) => !new RegExp(`rendercheck\\s+${cmd}\\b`).test(cliMd));
    expect(missing).toEqual([]);
  });

  it('documents every flag and --fail-on value printed by --help', () => {
    const help = getHelp();
    expect(help.status).toBe(0);
    const flags = parseFlags(help.stdout);
    expect(flags.length).toBeGreaterThan(0);
    const missingFlags = flags.filter((flag) => !new RegExp(`${flag}\\b`).test(cliMd));
    expect(missingFlags).toEqual([]);

    const failOnValues = parseFailOnValues(help.stdout);
    expect(failOnValues.length).toBeGreaterThan(0);
    const missingValues = failOnValues.filter((value) => !cliMd.includes(`\`${value}\``));
    expect(missingValues).toEqual([]);
  });

  it('documents every option and short flag from src/cli/args.ts', () => {
    const missing: string[] = [];
    for (const [name, spec] of Object.entries(OPTIONS)) {
      if (!new RegExp(`--${name}\\b`).test(cliMd)) missing.push(`--${name}`);
      if ('short' in spec && spec.short && !new RegExp(`\`-${spec.short}\``).test(cliMd)) {
        missing.push(`-${spec.short}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('is linked from packages/rendercheck/README.md', () => {
    expect(readmeMd).toMatch(/\[[^\]]+\]\(\.?\/?CLI\.md(?:#[^)]*)?\)/);
  });
});
