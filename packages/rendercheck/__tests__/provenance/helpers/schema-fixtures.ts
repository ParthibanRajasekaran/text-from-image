/**
 * Real reports for the schema tests: a provenance report for every fixture file, a comparison for
 * every pair and for hand-made reports that reach each signal change and warning, and folder
 * reports produced by the diff command on real directories. Nothing here is written by hand
 * except the inputs; every report comes out of the code under test.
 */
import fs from 'node:fs';
import path from 'node:path';
import { checkProvenance, compareReports, type ComparisonReport } from '../../../src/provenance';
import { pairFixtures } from '../builders/pairs';
import { allFixtures } from '../fixtures';
import { c2paClaim, made, plain, reportOf, textClaim, xmpClaim } from './compare';
import { inproc, pair, tmpDir } from './cli';
import type { SchemaName } from './schemas';

export interface Sample {
  name: string;
  value: any;
}

let reportCache: Sample[] | undefined;
/** One provenance report for each fixture file of the reader. */
export function reportSamples(): Sample[] {
  return (reportCache ??= allFixtures().map((f) => ({ name: f.name, value: JSON.parse(JSON.stringify(checkProvenance(f.bytes))) })));
}

let comparisonCache: Sample[] | undefined;
/** A comparison for every pair fixture, plus hand-made inputs for warnings and every kind of signal change. */
export function comparisonSamples(): Sample[] {
  if (comparisonCache) return comparisonCache;
  const out: Sample[] = pairFixtures().map((p) => ({ name: p.name, value: reportOf(p.original, p.processed) }));
  const hand = (name: string, a: ReturnType<typeof made>, b: ReturnType<typeof made>) => {
    const r = compareReports(a, b);
    if ('ok' in r) throw new Error(`hand-made pair ${name} was refused`);
    out.push({ name, value: r as ComparisonReport });
  };
  hand('both-sides-incomplete', made([xmpClaim()], { warnings: ['scan_incomplete'] }), made([], { warnings: ['scan_incomplete'] }));
  hand('unreadable-signals-both-sides', made([c2paClaim()], { unreadable: [{ kind: 'xmp', reason: 'a reason' }] }), made([], { unreadable: [{ kind: 'png-text', reason: 'another reason' }] }));
  hand('every-change-kind', made([xmpClaim(), c2paClaim(), textClaim()]), made([xmpClaim('composited_or_edited'), c2paClaim(), plain('png-text'), plain('xmp')]));
  hand('claim-strength-changed', made([c2paClaim()]), made([{ ...c2paClaim(), claim_strength: 'unsigned' }]));
  return (comparisonCache = out.map((s) => ({ name: s.name, value: JSON.parse(JSON.stringify(s.value)) })));
}

type Entry = string | Uint8Array;
const make = (root: string, side: string, files: Record<string, Entry>): string => {
  const dir = path.join(root, side);
  fs.mkdirSync(dir, { recursive: true });
  for (const [rel, bytes] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), bytes);
  }
  return dir;
};

let folderCache: Sample[] | undefined;
/** Folder reports from the diff command: a mixed folder with every kind of entry, and an empty one. */
export function folderSamples(): Sample[] {
  if (folderCache) return folderCache;
  process.env.RENDERCHECK_NO_USAGE_LOG = '1';
  const base = tmpDir('rc-schema-folder-');
  process.on('exit', () => fs.rmSync(base, { recursive: true, force: true }));
  const lost = pair('claim-removed');
  const survived = pair('same-claim');
  const changed = pair('kind-changed');
  const nothing = pair('original-without-claim');
  const incomplete = allFixtures().find((f) => {
    const r = checkProvenance(f.bytes);
    return r.outcome !== 'invalid' && r.warnings.includes('scan_incomplete');
  });
  if (!incomplete) throw new Error('no fixture with a scan_incomplete warning');
  const run = (name: string, orig: Record<string, Entry>, proc: Record<string, Entry>): Sample => {
    const root = path.join(base, name);
    const r = inproc(['provenance', 'diff', make(root, 'original', orig), make(root, 'processed', proc), '--json']);
    if (r.status !== 0) throw new Error(`folder run ${name} exited ${r.status}: ${r.stderr}`);
    return { name, value: JSON.parse(r.stdout) };
  };
  folderCache = [
    run(
      'mixed',
      {
        'lost.png': lost.original,
        'sub/survived.png': survived.original,
        'changed.png': changed.original,
        'nothing.png': nothing.original,
        'unusable.png': survived.original,
        'warned.png': incomplete.bytes,
        'only-here.png': survived.original,
        'notes.txt': 'not an image',
      },
      {
        'lost.png': lost.processed,
        'sub/survived.png': survived.processed,
        'changed.png': changed.processed,
        'nothing.png': nothing.processed,
        'unusable.png': new Uint8Array(0),
        'warned.png': lost.processed,
        'only-there.jpg': survived.processed,
      }
    ),
    run('empty', {}, {}),
  ];
  return folderCache;
}

export function samplesFor(name: SchemaName): Sample[] {
  return name === 'report' ? reportSamples() : name === 'comparison' ? comparisonSamples() : folderSamples();
}
