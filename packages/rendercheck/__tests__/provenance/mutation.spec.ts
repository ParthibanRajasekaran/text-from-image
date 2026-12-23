/**
 * Task 10.1: the seeded mutation test. Fixtures are cut, flipped, reordered and extended with a
 * seeded generator, and the invariants of the design are checked on every result:
 *
 *  1. Exactly one of the four outcomes, a sound report, and no thrown error.
 *  2. Cut or flipped bytes never create an AI claim without an intact claim signal. A claim unit is
 *     one whole chunk (PNG) or the metadata segments of one signal (JPEG), found by a reader of
 *     this test file that is independent of the pipeline. After a cut, a claim needs a claim unit
 *     of the original that is still whole, byte for byte, in the cut file. After a flip outside
 *     every metadata unit, the same holds. A flip inside a metadata unit may turn a non-claim into
 *     a real claim (for example the case of a key), so there the claim must come from a unit that
 *     gives the same claim when it stands alone in a minimal file.
 *  3. Adding a text chunk that is no claim before the first IEND never removes a claim, while the
 *     chunk limit is not reached.
 *  4. Reordering the chunks before the first IEND keeps the outcome and the signals.
 *  5. The same bytes give an identical report.
 *  6. The report stays inside the documented caps.
 *
 * Seeds: a fixed list runs every time. `RENDERCHECK_MUTATION_SEEDS=<count>` adds that many more
 * seeds, `RENDERCHECK_MUTATION_ROUNDS=<n>` raises the mutations per fixture and seed.
 * A failure prints its seed, the fixture and the operation.
 */
import { describe, expect, it, vi } from 'vitest';
import { checkProvenance, type ProvenanceReport } from '../../src/provenance';
import { MAX_CHUNKS, MAX_UNREADABLE_LISTED, MAX_UNTRUSTED_TOTAL_CHARS, MAX_UNTRUSTED_VALUE_CHARS } from '../../src/provenance/limits';
import { allFixtures } from './fixtures';
import { concat, equal, readU16, readU32 } from './builders/bytes';
import { baseJpeg, insertAfterApp0, listSegments } from './builders/jpeg';
import { ihdr, idat, iend, png, textChunk, PNG_SIGNATURE, ztxtRaw, DAMAGED_DEFLATE } from './builders/png';
import { comfyPrompt } from './builders/generators';

const FIXED_SEEDS = [1, 20260101, 0xc0ffee];
const extraSeeds = Number(process.env.RENDERCHECK_MUTATION_SEEDS ?? 0) || 0;
const ROUNDS = Number(process.env.RENDERCHECK_MUTATION_ROUNDS ?? 0) || 3;
const SEEDS = [...FIXED_SEEDS, ...Array.from({ length: extraSeeds }, (_, i) => 1000 + i)];
const MAX_FIXTURE_BYTES = 20_000;

/** mulberry32: a small seeded generator, so a failure can be repeated from its seed. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const OUTCOMES = ['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found', 'invalid'];
const KNOWN_WARNINGS = ['scan_incomplete', 'trailing_data', 'embedded_image_not_scanned', 'ingredients_not_scanned', 'Remote manifest referenced, not fetched.'];
const HIDDEN = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}]/u;
const isClaim = (r: ProvenanceReport): boolean => r.outcome === 'ai_claim_in_metadata';
const cp = (s: string): number => [...s].length;

/** Invariants 1, 5 and 6 on one report. Returns the problems found, without throwing. */
function soundness(bytes: Uint8Array): { report?: ProvenanceReport; problems: string[] } {
  const problems: string[] = [];
  let r: ProvenanceReport;
  try {
    r = checkProvenance(bytes);
  } catch (e) {
    return { problems: [`threw: ${String(e)}`] };
  }
  const again = checkProvenance(Uint8Array.from(bytes));
  if (JSON.stringify(again) !== JSON.stringify(r)) problems.push('the same bytes gave two different reports');
  if (!OUTCOMES.includes(r.outcome)) problems.push(`unknown outcome ${String(r.outcome)}`);
  if (r.conclusive !== false) problems.push('conclusive is not false');
  if (r.report_version !== 1) problems.push('report_version is not 1');
  if (r.outcome === 'invalid') {
    if (!r.reason) problems.push('invalid report without a reason');
    if (r.signals.length) problems.push('invalid report with signals');
  } else if (r.reason !== undefined) problems.push('reason on a report that is not invalid');
  if (r.signals.some((s) => s.ai_claim) !== isClaim(r)) problems.push('outcome and signals disagree about a claim');
  if (r.outcome === 'metadata_without_ai_claim' && r.signals.length === 0) problems.push('metadata_without_ai_claim without a signal');
  if (r.outcome === 'no_provenance_found' && r.signals.length) problems.push('no_provenance_found with signals');
  // Limits: the caps of the documented limits, and the fixed vocabulary of the warnings.
  if (r.unreadable_signals.length > MAX_UNREADABLE_LISTED + 1) problems.push(`${r.unreadable_signals.length} unreadable signals listed`);
  for (const w of r.warnings) if (!KNOWN_WARNINGS.includes(w)) problems.push(`unknown warning ${w}`);
  if (new Set(r.warnings).size !== r.warnings.length) problems.push('duplicate warnings');
  let total = 0;
  for (const e of r.untrusted_data) {
    const n = cp(e.text);
    total += n;
    if (n > MAX_UNTRUSTED_VALUE_CHARS) problems.push(`untrusted value of ${n} code points`);
    if (HIDDEN.test(e.text.replace(/�/g, ''))) problems.push('hidden character in untrusted text');
  }
  if (total > MAX_UNTRUSTED_TOTAL_CHARS) problems.push(`${total} untrusted code points in all`);
  if (r.untrusted_data.length > r.signals.length + 1) problems.push('more untrusted entries than signals');
  for (const s of [r.summary, r.notice, r.prohibited_uses, ...(r.reason ? [r.reason] : []), ...r.warnings, ...r.unreadable_signals.flatMap((u) => [u.kind, u.reason])]) {
    if (s.length > 300) problems.push(`written string of ${s.length} characters`);
  }
  if (JSON.stringify(r).length > 40_000) problems.push(`report of ${JSON.stringify(r).length} characters`);
  return { report: r, problems };
}

// ---- An independent reader: the units of metadata in a file ----

interface Unit {
  start: number;
  end: number;
  /** Raw bytes that must all be present for the unit to be intact. */
  parts: Uint8Array[];
  /** The unit alone in a minimal file. */
  alone: Uint8Array;
}

const METADATA_PNG = new Set(['tEXt', 'zTXt', 'iTXt', 'caBX']);
const XMP_HEADER = 'http://ns.adobe.com/xap/1.0/\0';
const text = (b: Uint8Array): string => Buffer.from(b).toString('latin1');

function pngChunks(bytes: Uint8Array): Array<{ type: string; start: number; end: number }> {
  const out: Array<{ type: string; start: number; end: number }> = [];
  let at = 8;
  while (at + 12 <= bytes.length) {
    const length = readU32(bytes, at);
    if (length > bytes.length - at - 12) break;
    const type = text(bytes.subarray(at + 4, at + 8));
    out.push({ type, start: at, end: at + 12 + length });
    at += 12 + length;
    if (type === 'IEND') break;
  }
  return out;
}

function metadataUnits(bytes: Uint8Array): Unit[] {
  if (bytes[0] === 0x89) {
    return pngChunks(bytes)
      .filter((c) => METADATA_PNG.has(c.type))
      .map((c) => ({ start: c.start, end: c.end, parts: [bytes.subarray(c.start, c.end)], alone: png([ihdr(), bytes.subarray(c.start, c.end), idat(), iend()]) }));
  }
  const read = listSegments(bytes);
  const raw = (s: { offset: number; data: Uint8Array }) => bytes.subarray(s.offset, s.offset + 4 + s.data.length);
  const units: Unit[] = [];
  const app11 = read.segments.filter((s) => s.marker === 0xeb);
  for (const s of read.segments) {
    if (s.marker === 0xe1 && text(s.data.subarray(0, XMP_HEADER.length)) === XMP_HEADER) {
      units.push({ start: s.offset, end: s.offset + 4 + s.data.length, parts: [raw(s)], alone: insertAfterApp0(baseJpeg(), [raw(s)]) });
    }
  }
  // All APP11 fragments of the file make one unit: the pieces of a manifest may be spread over several segments.
  if (app11.length) {
    units.push({ start: app11[0].offset, end: app11[app11.length - 1].offset + 4 + app11[app11.length - 1].data.length, parts: app11.map(raw), alone: insertAfterApp0(baseJpeg(), app11.map(raw)) });
  }
  return units;
}

const contains = (haystack: Uint8Array, needle: Uint8Array): boolean => Buffer.from(haystack).includes(Buffer.from(needle));

/** Claim units of the original: units that give an AI claim when they stand alone. */
function claimUnits(bytes: Uint8Array): Unit[] {
  return metadataUnits(bytes).filter((u) => isClaim(checkProvenance(u.alone)));
}

// ---- The mutations ----

type Op = { name: string; bytes: Uint8Array; kind: 'cut' | 'flip' | 'other'; flipAt?: number };

function mutations(bytes: Uint8Array, next: () => number): Op[] {
  const ops: Op[] = [];
  const pick = (n: number): number => Math.floor(next() * n);
  for (let k = 0; k < ROUNDS; k++) {
    const cut = pick(bytes.length);
    ops.push({ name: `cut at ${cut}`, bytes: bytes.slice(0, cut), kind: 'cut' });
    const at = pick(bytes.length);
    const bit = pick(8);
    const flipped = bytes.slice();
    flipped[at] ^= 1 << bit;
    ops.push({ name: `flip bit ${bit} of byte ${at}`, bytes: flipped, kind: 'flip', flipAt: at });
    // A flip that touches the length bytes or marker bytes, where structure changes.
    const from = pick(bytes.length);
    const span = 1 + pick(8);
    const scrambled = bytes.slice();
    for (let i = from; i < Math.min(bytes.length, from + span); i++) scrambled[i] = pick(256);
    ops.push({ name: `scramble ${span} bytes at ${from}`, bytes: scrambled, kind: 'other' });
    const delFrom = pick(bytes.length);
    const delLen = 1 + pick(40);
    ops.push({ name: `delete ${delLen} bytes at ${delFrom}`, bytes: concat(bytes.subarray(0, delFrom), bytes.subarray(delFrom + delLen)), kind: 'other' });
    const dupFrom = pick(bytes.length);
    const dupLen = 1 + pick(60);
    ops.push({ name: `repeat ${dupLen} bytes at ${dupFrom}`, bytes: concat(bytes.subarray(0, dupFrom + dupLen), bytes.subarray(dupFrom, dupFrom + dupLen), bytes.subarray(dupFrom + dupLen)), kind: 'other' });
  }
  return ops;
}

function shuffled<T>(items: T[], next: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The chunks of a PNG that has an IEND and is within the chunk limit, or undefined. */
function pngParts(bytes: Uint8Array): { before: Uint8Array[]; endAt: number; count: number } | undefined {
  if (bytes[0] !== 0x89) return undefined;
  const chunks = pngChunks(bytes);
  const last = chunks[chunks.length - 1];
  if (!last || last.type !== 'IEND') return undefined;
  return { before: chunks.slice(0, -1).map((c) => bytes.subarray(c.start, c.end)), endAt: last.start, count: chunks.length };
}

const signalKey = (r: ProvenanceReport): string[] => r.signals.map((s) => JSON.stringify(s)).sort();

function runSeed(seed: number): string[] {
  const failures: string[] = [];
  const next = rng(seed);
  const fail = (fixture: string, op: string, message: string) => failures.push(`seed ${seed} | ${fixture} | ${op} | ${message}`);
  for (const f of allFixtures()) {
    if (f.bytes.length > MAX_FIXTURE_BYTES) continue;
    const original = soundness(f.bytes);
    for (const p of original.problems) fail(f.name, 'intact', p);
    const claims = claimUnits(f.bytes);
    const metadata = metadataUnits(f.bytes);

    // Invariants 1, 2, 5 and 6 on cut, flipped and damaged copies.
    for (const op of mutations(f.bytes, next)) {
      const { report, problems } = soundness(op.bytes);
      for (const p of problems) fail(f.name, op.name, p);
      if (!report || !isClaim(report)) continue;
      const intact = claims.filter((u) => u.parts.every((part) => contains(op.bytes, part)));
      if (op.kind === 'cut') {
        if (intact.length === 0) fail(f.name, op.name, 'a claim in a cut file without an intact claim unit');
      } else if (op.kind === 'flip') {
        const inMetadata = metadata.some((u) => op.flipAt! >= u.start && op.flipAt! < u.end);
        if (!inMetadata && intact.length === 0) fail(f.name, op.name, 'a flip outside every metadata unit created a claim');
        if (inMetadata && intact.length === 0 && !claimUnits(op.bytes).length) fail(f.name, op.name, 'a flip inside metadata gave a claim that no unit gives on its own');
      } else if (claimUnits(op.bytes).length === 0 && intact.length === 0) {
        fail(f.name, op.name, 'a claim that no unit of the damaged file gives on its own');
      }
    }

    // Invariants 3 and 4 need a PNG with an IEND, and room under the chunk limit.
    const parts = pngParts(f.bytes);
    if (!parts || !original.report || parts.count + 2 > MAX_CHUNKS) continue;
    const o = original.report;
    const header = parts.before.slice(0, 1);
    const body = parts.before.slice(1);
    const rebuild = (chunks: Uint8Array[]): Uint8Array => concat(PNG_SIGNATURE, ...chunks, f.bytes.subarray(parts.endAt));

    // 3: a text chunk that is no claim, at a random place before the first IEND.
    for (let k = 0; k < ROUNDS; k++) {
      const place = Math.floor(next() * (parts.before.length + 1));
      const extra = textChunk(k % 2 ? 'Comment' : 'Software', `mutation ${seed} ${k}`);
      const added = rebuild([...parts.before.slice(0, place), extra, ...parts.before.slice(place)]);
      const r = soundness(added);
      for (const p of r.problems) fail(f.name, `add text chunk at ${place}`, p);
      if (!r.report) continue;
      if (isClaim(o) && !isClaim(r.report)) fail(f.name, `add text chunk at ${place}`, 'a claim was removed by an added text chunk');
      if (!isClaim(o) && isClaim(r.report)) fail(f.name, `add text chunk at ${place}`, 'an added non-claim text chunk created a claim');
      if (o.outcome !== r.report.outcome) fail(f.name, `add text chunk at ${place}`, `outcome ${o.outcome} became ${r.report.outcome}`);
    }

    // 4: the chunks before the first IEND in another order. The header stays first, as in any PNG.
    const skipForBudget = o.warnings.includes('scan_incomplete') || o.unreadable_signals.length > MAX_UNREADABLE_LISTED;
    if (!skipForBudget) {
      for (let k = 0; k < ROUNDS; k++) {
        const order = shuffled(body, next);
        const r = soundness(rebuild([...header, ...order]));
        for (const p of r.problems) fail(f.name, 'reorder', p);
        if (!r.report) continue;
        if (r.report.outcome !== o.outcome) fail(f.name, 'reorder', `outcome ${o.outcome} became ${r.report.outcome}`);
        if (JSON.stringify(signalKey(r.report)) !== JSON.stringify(signalKey(o))) fail(f.name, 'reorder', 'the signals changed');
        if (JSON.stringify(r.report.unreadable_signals.map((u) => u.kind).sort()) !== JSON.stringify(o.unreadable_signals.map((u) => u.kind).sort())) fail(f.name, 'reorder', 'the unreadable signals changed');
      }
    }
  }
  return failures;
}

vi.setConfig({ testTimeout: 60_000 });

describe('provenance: seeded mutation invariants', () => {
  it('has a witness reader that finds the claim units of known fixtures', () => {
    const named = (n: string) => allFixtures().find((f) => f.name === n)!.bytes;
    expect(claimUnits(named('comfy-prompt-only'))).toHaveLength(1);
    expect(claimUnits(named('comfy-prompt-plain-text'))).toHaveLength(0);
    expect(claimUnits(named('c2pa-jpeg-trained'))).toHaveLength(1);
    expect(claimUnits(named('c2pa-jpeg-camera'))).toHaveLength(0);
    expect(metadataUnits(named('xmp-two-packets')).length).toBeGreaterThan(0);
    // The mutation helpers themselves are consistent.
    const bytes = named('comfy-prompt-only');
    expect(equal(concat(PNG_SIGNATURE, ...pngParts(bytes)!.before, bytes.subarray(pngParts(bytes)!.endAt)), bytes)).toBe(true);
    expect(readU16(Uint8Array.of(1, 2), 0)).toBe(258);
  });


  it('keeps every cap on crafted files that go over each limit', () => {
    const check = (label: string, bytes: Uint8Array): ProvenanceReport => {
      const { report, problems } = soundness(bytes);
      expect(problems, label).toEqual([]);
      return report!;
    };
    // 150 damaged chunks: 100 are listed one by one and the rest fold into one entry.
    const damaged = check('150 damaged chunks', png([ihdr(), ...Array.from({ length: 150 }, () => ztxtRaw('prompt', DAMAGED_DEFLATE)), idat(), iend()]));
    expect(damaged.unreadable_signals).toHaveLength(MAX_UNREADABLE_LISTED + 1);
    // Twelve claims of 600 characters, some with hidden characters: 512 per value and 4,096 in all.
    const long = (i: number) => textChunk('prompt', comfyPrompt(`${i}\u0007`.repeat(1) + 'x'.repeat(600)));
    const many = check('twelve long values', png([ihdr(), ...Array.from({ length: 12 }, (_, i) => long(i)), idat(), iend()]));
    expect(many.untrusted_data_truncated).toBe(true);
    expect(many.untrusted_data.reduce((n, e) => n + cp(e.text), 0)).toBeLessThanOrEqual(MAX_UNTRUSTED_TOTAL_CHARS);
    expect(many.untrusted_data.every((e) => cp(e.text) <= MAX_UNTRUSTED_VALUE_CHARS)).toBe(true);
    // The chunk limit counts every chunk: a claim in the 9,990th chunk is read, one after the 10,000th is not.
    const filler = (n: number) => Array.from({ length: n }, () => textChunk('Comment', 'x'));
    const early = check('claim inside the chunk limit', png([ihdr(), ...filler(9_000), textChunk('prompt', comfyPrompt()), idat(), iend()]));
    expect(early.outcome).toBe('ai_claim_in_metadata');
    const late = check('claim past the chunk limit', png([ihdr(), ...filler(MAX_CHUNKS + 5), textChunk('prompt', comfyPrompt()), idat(), iend()]));
    expect(late.outcome).not.toBe('ai_claim_in_metadata');
    expect(late.warnings).toContain('scan_incomplete');
  });

  it.each(SEEDS.map((s) => [s] as const))('holds the invariants for seed %i', (seed) => {
    const failures = runSeed(seed);
    expect(failures.slice(0, 20), `seed ${seed}: ${failures.length} failures`).toEqual([]);
  });
});
