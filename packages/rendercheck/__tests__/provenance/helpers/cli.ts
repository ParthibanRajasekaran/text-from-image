/** Runs the `provenance` command in this process, with standard output and error captured. */
import { vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { OPTIONS } from '../../../src/cli/args';
import { runProvenance } from '../../../src/cli/provenance';
import { pairFixtures, type PairFixture } from '../builders/pairs';

export interface Ran {
  status: number;
  stdout: string;
  stderr: string;
}

/** Same argument handling as src/cli/index.ts: the command word is dropped before `runProvenance`. */
export function inproc(argv: string[]): Ran {
  const { values, positionals } = parseArgs({ args: argv, allowPositionals: true, options: OPTIONS });
  let stdout = '';
  let stderr = '';
  const o = vi.spyOn(process.stdout, 'write').mockImplementation((s: string | Uint8Array) => ((stdout += String(s)), true));
  const e = vi.spyOn(process.stderr, 'write').mockImplementation((s: string | Uint8Array) => ((stderr += String(s)), true));
  const c = vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void (stderr += a.join(' ') + '\n'));
  try {
    const status = runProvenance({ files: positionals.slice(1), json: values.json, quiet: values.quiet, failOn: values['fail-on'] });
    return { status, stdout, stderr };
  } finally {
    o.mockRestore();
    e.mockRestore();
    c.mockRestore();
  }
}

export const pair = (name: string): PairFixture => {
  const p = pairFixtures().find((x) => x.name === name);
  if (!p) throw new Error(`no pair ${name}`);
  return p;
};

/** One pair for each headline. */
export const HEADLINE_PAIRS = { survived: 'same-claim', changed: 'kind-changed', lost: 'claim-removed', nothing_to_preserve: 'original-without-claim' } as const;
export type HeadlineName = keyof typeof HEADLINE_PAIRS;

export const tmpDir = (prefix: string): string => fs.mkdtempSync(path.join(os.tmpdir(), prefix));

/** Writes the two buffers of a named pair into `dir` and returns their paths. */
export function writePair(dir: string, name: string): { a: string; b: string } {
  const p = pair(name);
  const a = path.join(dir, `${name}-original.png`);
  const b = path.join(dir, `${name}-processed.png`);
  fs.writeFileSync(a, p.original);
  fs.writeFileSync(b, p.processed);
  return { a, b };
}
