/**
 * The `rendercheck provenance <file>` command. It reads metadata only, never calls the lenient
 * `loadImage`, and returns an exit code instead of throwing, so an `invalid` report is printed
 * on standard output before the exit.
 */
import { checkProvenance, loadFile, renderText, reportForTooLarge } from '../provenance';
import type { ProvenanceReport } from '../provenance';
import { logUsage } from './usage';
import fs from 'node:fs';
import { DIFF_USAGE, runDiff } from './diff';

export const EXIT_REMINDER = 'Exit code 0 means a report was produced, not that the image passed any check.';
const USAGE = 'Usage: rendercheck provenance <file> [--json] [--quiet] [--fail-on ai-claim]';

export interface ProvenanceArgs {
  /** Words after the command name. */
  files: string[];
  json?: boolean;
  quiet?: boolean;
  failOn?: string;
}

export function runProvenance(args: ProvenanceArgs): number {
  // `diff` followed by at least one more word selects the diff form. A lone `diff` is a file name.
  if (args.files[0] === 'diff' && args.files.length > 1) {
    return runDiff({ paths: args.files.slice(1), json: args.json, quiet: args.quiet, failOn: args.failOn });
  }
  // Argument checks come first: nothing is read until they pass.
  if (args.failOn !== undefined && args.failOn !== 'ai-claim') {
    console.error(`rendercheck: unknown --fail-on value "${args.failOn}". The only accepted value is: ai-claim`);
    return 2;
  }
  if (args.files.length !== 1) {
    console.error(USAGE);
    return 2;
  }

  // A lone `diff` stays a file name, but when no such file exists the likelier mistake is a missing
  // pair of arguments, so say that instead of reporting a missing file.
  if (args.files[0] === 'diff' && !fs.existsSync('diff')) {
    console.error(DIFF_USAGE);
    return 2;
  }

  const t0 = Date.now();
  const loaded = loadFile(args.files[0]);
  if (loaded.kind === 'tool_error') {
    console.error(`rendercheck: ${loaded.message}`);
    return 2;
  }
  const report: ProvenanceReport = loaded.kind === 'too_large' ? reportForTooLarge(loaded.size) : checkProvenance(loaded.bytes);

  process.stdout.write(args.json ? JSON.stringify(report, null, 2) + '\n' : renderText(report));
  // The record holds the outcome and the duration only: no path, no name, no metadata text.
  logUsage({ surface: 'cli', tool: 'provenance', outcome: report.outcome, ms: Date.now() - t0 });

  if (report.outcome === 'invalid') return 2;
  if (args.failOn === 'ai-claim' && report.outcome === 'ai_claim_in_metadata') return 1;
  if (!args.json && !args.quiet) process.stderr.write(EXIT_REMINDER + '\n');
  return 0;
}
