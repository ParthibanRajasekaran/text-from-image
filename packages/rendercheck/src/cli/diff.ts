/**
 * The `rendercheck provenance diff <original> <processed>` command. It reads each file with the
 * provenance reader, compares the two reports with `compareReports` and prints the result. It
 * returns an exit code instead of throwing, and prints nothing but a report on standard output.
 */
import path from 'node:path';
import { checkProvenance, compareReports, loadFile, NOTICE, PROHIBITED_USES, reportForTooLarge, sanitiseName } from '../provenance';
import type { ComparisonReport, Headline, ProvenanceReport, SignalChange, SignalSide } from '../provenance';
import { isDirectory, pairFolders } from './folder';
import { logUsage } from './usage';

export const DIFF_USAGE = 'Usage: rendercheck provenance diff <original> <processed> [--json] [--quiet] [--fail-on lost|changed]';
export const GATE_VALUES = ['lost', 'changed'] as const;
export const EXIT_REMINDER = 'Exit code 0 means a report was produced, not that the image passed any check.';

export interface DiffArgs {
  /** The words after `diff`. */
  paths: string[];
  json?: boolean;
  quiet?: boolean;
  failOn?: string;
}

type Side = 'original' | 'processed';

/** The result of reading and comparing one pair: a report, or the side that cannot be used and why. */
export type PairResult = { ok: true; report: ComparisonReport } | { ok: false; side: Side; reason: string };

function readReport(file: string): { report: ProvenanceReport } | { error: string } {
  const loaded = loadFile(file);
  if (loaded.kind === 'tool_error') return { error: loaded.message };
  return { report: loaded.kind === 'too_large' ? reportForTooLarge(loaded.size) : checkProvenance(loaded.bytes) };
}

/**
 * Reads the original, then the processed file, and compares them. The original is named first when
 * both are unusable, and the processed file is not read when the original already is.
 */
export function comparePair(originalFile: string, processedFile: string): PairResult {
  const o = readReport(originalFile);
  if ('error' in o) return { ok: false, side: 'original', reason: o.error };
  if (o.report.outcome === 'invalid') return { ok: false, side: 'original', reason: o.report.reason ?? 'unusable file' };
  const p = readReport(processedFile);
  if ('error' in p) return { ok: false, side: 'processed', reason: p.error };
  const result = compareReports(o.report, p.report);
  return 'ok' in result ? { ok: false, side: result.side, reason: result.reason } : { ok: true, report: result };
}

const fail = (message: string): number => {
  process.stderr.write(`rendercheck: ${message}\n`);
  return 2;
};

function sideText(s: SignalSide): string {
  const bits: string[] = [];
  if (s.ai_claim) bits.push('ai claim');
  if (s.claim_strength) bits.push(`strength ${s.claim_strength}`);
  if (s.claim_kind) bits.push(`kind ${s.claim_kind}`);
  return bits.length ? bits.join(', ') : 'no ai claim';
}

function signalLine(s: SignalChange): string {
  const head = `  - ${s.change}: type ${s.type}`;
  const o = s.original;
  const p = s.processed;
  if (s.change === 'kept' && o) return `${head}, ${sideText(o)}`;
  if (s.change === 'lost' && o) return `${head}, ${sideText(o)} (original only)`;
  if (s.change === 'added' && p) return `${head}, ${sideText(p)} (processed only)`;
  return `${head}, differs ${(s.differs ?? []).join(', ')} (original: ${o ? sideText(o) : 'none'}; processed: ${p ? sideText(p) : 'none'})`;
}

/** The text form of one comparison report. Every line is built from closed sets and fixed text. */
export function renderComparisonText(r: ComparisonReport): string {
  const lines = [`headline: ${r.headline}`, `summary: ${r.summary}`, `original: outcome ${r.original.outcome}`, `processed: outcome ${r.processed.outcome}`, 'signals:'];
  if (r.signals.length === 0) lines.push('  none');
  for (const s of r.signals) lines.push(signalLine(s));
  if (r.warnings.length) lines.push('warnings:', ...r.warnings.map((w) => `  - ${w}`));
  lines.push(`notice: ${r.notice}`, `prohibited uses: ${r.prohibited_uses}`, `conclusive: ${r.conclusive}`);
  return lines.join('\n') + '\n';
}

/** True when the gate named by the user is met by this headline. `changed` also fires on `lost`. */
export function gateMet(gate: string | undefined, headline: string): boolean {
  if (gate === 'lost') return headline === 'lost';
  if (gate === 'changed') return headline === 'lost' || headline === 'changed';
  return false;
}

export function runDiff(args: DiffArgs): number {
  // Argument checks come first: nothing is read until they pass.
  if (args.failOn !== undefined && !(GATE_VALUES as readonly string[]).includes(args.failOn)) {
    return fail(`unknown --fail-on value "${args.failOn}" for provenance diff. Accepted values: ${GATE_VALUES.join(', ')}`);
  }
  if (args.paths.length !== 2) {
    process.stderr.write(DIFF_USAGE + '\n');
    return 2;
  }
  const [original, processed] = args.paths;
  const dirs = [isDirectory(original), isDirectory(processed)];
  if (dirs[0] !== dirs[1]) {
    return fail(`cannot compare a directory with something that is not a directory (original is ${dirs[0] ? 'a directory' : 'not a directory'}, processed is ${dirs[1] ? 'a directory' : 'not a directory'}). Nothing was read.`);
  }
  return dirs[0] ? runFolder(original, processed, args) : runPair(original, processed, args);
}

function runPair(original: string, processed: string, args: DiffArgs): number {
  const t0 = Date.now();
  const result = comparePair(original, processed);
  if (!result.ok) return fail(`unusable input: ${result.side}: ${result.reason}`);
  const report = result.report;
  process.stdout.write(args.json ? JSON.stringify(report, null, 2) + '\n' : renderComparisonText(report));
  // The record holds the headline and the duration only: no path, no name, no metadata text.
  logUsage({ surface: 'cli', tool: 'provenance_diff', headline: report.headline, ms: Date.now() - t0 });
  if (gateMet(args.failOn, report.headline)) return 1;
  if (!args.json && !args.quiet) process.stderr.write(EXIT_REMINDER + '\n');
  return 0;
}

export interface FolderPairEntry {
  /** The relative path, sanitised. Untrusted text: it appears only here, never in a summary. */
  path: string;
  headline: Headline | 'unusable';
  /** Only on an unusable pair: the side that could not be used, and the reader's reason. */
  side?: Side;
  reason?: string;
  /** The comparison warnings of the pair, in the words of the single-pair report. Absent when there are none. */
  warnings?: string[];
}

export interface SummaryCounts {
  survived: number;
  changed: number;
  lost: number;
  nothing_to_preserve: number;
  unusable: number;
  only_in_original: number;
  only_in_processed: number;
  skipped: number;
}

export interface FolderReport {
  report_type: 'provenance_folder_comparison';
  report_version: 1;
  conclusive: false;
  summary: string;
  notice: string;
  prohibited_uses: string;
  summary_counts: SummaryCounts;
  pairs: FolderPairEntry[];
  only_in_original: string[];
  only_in_processed: string[];
}

/** Fixed text, like the summaries of a single comparison: nothing from a file or a path is put into it. */
export const FOLDER_SUMMARY =
  'Each pair of files was compared on metadata only. A lost headline can mean that the metadata was dropped when the image was resized or re-encoded. Files without a partner were not compared. This says nothing about how any image was made.';

const COUNT_ORDER = ['survived', 'changed', 'lost', 'nothing_to_preserve', 'unusable', 'only_in_original', 'only_in_processed', 'skipped'] as const;

export function renderFolderText(r: FolderReport): string {
  const lines = ['folder comparison', `summary: ${r.summary}`, `counts: ${COUNT_ORDER.map((k) => `${k} ${r.summary_counts[k]}`).join(', ')}`, 'pairs:'];
  if (r.pairs.length === 0) lines.push('  none');
  for (const p of r.pairs) {
    lines.push(p.headline === 'unusable' ? `  - ${JSON.stringify(p.path)}: unusable (${p.side}: ${p.reason})` : `  - ${JSON.stringify(p.path)}: ${p.headline}${p.warnings ? ` (warnings: ${p.warnings.join(', ')})` : ''}`);
  }
  lines.push('only in original:');
  if (r.only_in_original.length === 0) lines.push('  none');
  for (const f of r.only_in_original) lines.push(`  - ${JSON.stringify(f)}`);
  lines.push('only in processed:');
  if (r.only_in_processed.length === 0) lines.push('  none');
  for (const f of r.only_in_processed) lines.push(`  - ${JSON.stringify(f)}`);
  lines.push(`notice: ${r.notice}`, `prohibited uses: ${r.prohibited_uses}`, `conclusive: ${r.conclusive}`);
  return lines.join('\n') + '\n';
}

/** Compares the pairs one at a time, so only one pair is ever held in memory. */
function runFolder(original: string, processed: string, args: DiffArgs): number {
  const t0 = Date.now();
  // Both directories are listed, and every limit checked, before anything is read or compared.
  const found = pairFolders(original, processed);
  if (!found.ok) return fail(found.message);

  const counts: SummaryCounts = {
    survived: 0,
    changed: 0,
    lost: 0,
    nothing_to_preserve: 0,
    unusable: 0,
    only_in_original: found.only_in_original.length,
    only_in_processed: found.only_in_processed.length,
    skipped: found.skipped,
  };
  const pairs: FolderPairEntry[] = [];
  let gateFired = false;
  for (const rel of found.pairs) {
    const result = comparePair(path.join(original, rel), path.join(processed, rel));
    if (result.ok) {
      counts[result.report.headline]++;
      if (gateMet(args.failOn, result.report.headline)) gateFired = true;
      const entry: FolderPairEntry = { path: sanitiseName(rel), headline: result.report.headline };
      if (result.report.warnings.length > 0) entry.warnings = [...result.report.warnings];
      pairs.push(entry);
    } else {
      // An unusable pair never meets a gate.
      counts.unusable++;
      pairs.push({ path: sanitiseName(rel), headline: 'unusable', side: result.side, reason: result.reason });
    }
  }
  const report: FolderReport = {
    report_type: 'provenance_folder_comparison',
    report_version: 1,
    conclusive: false,
    summary: FOLDER_SUMMARY,
    notice: NOTICE,
    prohibited_uses: PROHIBITED_USES,
    summary_counts: counts,
    pairs,
    only_in_original: found.only_in_original.map(sanitiseName),
    only_in_processed: found.only_in_processed.map(sanitiseName),
  };
  process.stdout.write(args.json ? JSON.stringify(report, null, 2) + '\n' : renderFolderText(report));
  if (counts.unusable > 0 && !args.quiet) {
    process.stderr.write(`rendercheck: ${counts.unusable} unusable pair${counts.unusable === 1 ? '' : 's'} not compared (see the report); unusable pairs never meet a --fail-on gate\n`);
  }
  // The record holds the number of pairs and the duration only: no path, no name, no metadata text.
  logUsage({ surface: 'cli', tool: 'provenance_diff', pairs: found.pairs.length, ms: Date.now() - t0 });
  if (gateFired) return 1;
  if (!args.json && !args.quiet) process.stderr.write(EXIT_REMINDER + '\n');
  return 0;
}
