/**
 * Turns a file's bytes into one ProvenanceReport. It decides the format, walks the container, reads
 * each signal with the modules built for it, and then picks the outcome. Pure and synchronous: it
 * never throws, never touches the file system and never uses the network.
 *
 * Decisions, in one place:
 * - A signal read is one that parsed, claim or not. An unreadable signal goes to `unreadable_signals`
 *   with its kind and a static reason, and is never counted as read.
 * - Outcome: any AI claim wins; else at least one signal read; else a usable image gives
 *   `no_provenance_found`. A container error with no signal read gives `invalid`; with a signal read
 *   it keeps the signals and adds the warning `scan_incomplete`.
 * - A PNG text chunk that fails to read is listed as an unreadable `png-text` signal whatever its key,
 *   because a damaged chunk hides its key. An XMP packet in an iTXt chunk is read as XMP only when the
 *   key is `XML:com.adobe.xmp`.
 * - An XMP packet gives one signal per source type value, plus one more signal when it carries a
 *   `dcterms:provenance` reference. A packet with neither gives no signal.
 * - A manifest is one signal. It is an AI claim when any source type it lists is an AI claim, and its
 *   kind is that of the first AI source type in the order the reader lists them (actions first, then
 *   action templates, each in file order).
 * - The remote manifest note is a warning, because the report has no other place for plain notes.
 * - `untrusted_data` holds, in file order: the whole value of a generator chunk, each XMP source type
 *   value, and each source type value of a manifest. The remote reference address is not copied.
 * - JPEG manifest signals sit at the position of their store's first APP11 fragment.
 * - Warnings are deduplicated and listed in one fixed order.
 * - Untrusted text is cut while it is collected: a flat copy of at most 513 code points per value (so
 *   exactly 512 can be told from more), and nothing more once 4,096 code points are held. One empty
 *   marker value is kept after that so the report flag is still set.
 * - Compressed text shares one inflate budget per file. A chunk refused for the budget is listed as
 *   unreadable (kind xmp for an iTXt keyed XML:com.adobe.xmp, else png-text), adds scan_incomplete,
 *   and scanning goes on with the cheap chunks.
 * - At most 100 unreadable signals are listed one by one; the rest become one aggregate entry.
 * - JPEG APP11 fragments are joined one box instance at a time, so one bad instance hides no other.
 * - If a reader throws unexpectedly after something was read, the report keeps it and adds scan_incomplete.
 */
import { MAX_FILE_BYTES, MAX_INFLATED_TOTAL_BYTES, MAX_SIGNALS_LISTED, MAX_UNREADABLE_LISTED, MAX_UNTRUSTED_TOTAL_CHARS, MAX_UNTRUSTED_VALUE_CHARS } from './limits';
import { buildReport, type ClaimKind, type ProvenanceReport, type Signal, type UnreadableSignal } from './report';
import { sniff, walkJpeg, walkPng, type JpegItem, type WalkResult } from './container';
import { INFLATE_BUDGET_REASON, readTextChunk, recogniseGenerator, type InflateBudget } from './pngtext';
import { readXmp } from './xmp';
import { classifySourceType } from './sourcetypes';
import { C2PA_SIGNAL_DESCRIPTION, noValidation, readManifestStore, reassembleJumbf, type JpegJumbf } from './c2pa';

export const REMOTE_MANIFEST_NOTE = 'Remote manifest referenced, not fetched.';
const XMP_PNG_KEY = 'XML:com.adobe.xmp';

/** Fixed order of the warnings in a report. */
const WARNING_ORDER = ['scan_incomplete', 'signals_not_all_listed', 'trailing_data', 'embedded_image_not_scanned', 'ingredients_not_scanned', REMOTE_MANIFEST_NOTE];

const invalid = (reason: string): ProvenanceReport => buildReport({ outcome: 'invalid', reason });

/** The report for a file over the size limit. The caller never read the file. */
export function reportForTooLarge(_size: number): ProvenanceReport {
  return invalid(`file is larger than the ${MAX_FILE_BYTES / (1024 * 1024)} MiB size limit`);
}

interface Scan {
  /** The signals listed in the report: at most MAX_SIGNALS_LISTED, plus a claim of each strength that came later. */
  signals: Signal[];
  /** Every signal read, listed or not. */
  read: number;
  /** Whether any signal read is an AI claim. */
  claimed: boolean;
  /** The claim strengths the listed signals show, because the summary is built from them. */
  strengthsListed: Set<string>;
  unreadable: UnreadableSignal[];
  untrusted: string[];
  /** Code points held in `untrusted`, each value counted up to the per-value cap. */
  held: number;
  overflowed: boolean;
  warnings: Set<string>;
  budget: InflateBudget;
}

const newScan = (): Scan => ({ signals: [], read: 0, claimed: false, strengthsListed: new Set(), unreadable: [], untrusted: [], held: 0, overflowed: false, warnings: new Set(), budget: { remaining: MAX_INFLATED_TOTAL_BYTES } });

/**
 * A flat copy of the first 513 code points of a value. Built from single characters so it does not
 * keep a large parent string alive (a slice would), and it keeps lone surrogates as they are.
 */
export function boundedUntrustedCopy(value: string): string {
  const parts: string[] = [];
  for (const ch of value) {
    parts.push(ch);
    if (parts.length > MAX_UNTRUSTED_VALUE_CHARS) break;
  }
  return parts.join('');
}

function collect(scan: Scan, value: string): void {
  if (scan.held >= MAX_UNTRUSTED_TOTAL_CHARS) {
    if (!scan.overflowed && value.length > 0) {
      scan.overflowed = true;
      scan.untrusted.push('');
    }
    return;
  }
  const copy = boundedUntrustedCopy(value);
  scan.untrusted.push(copy);
  scan.held += Math.min([...copy].length, MAX_UNTRUSTED_VALUE_CHARS);
}

/** The first MAX_UNREADABLE_LISTED entries, then one aggregate entry for any others. */
function listUnreadable(all: readonly UnreadableSignal[]): UnreadableSignal[] {
  if (all.length <= MAX_UNREADABLE_LISTED) return [...all];
  const rest = all.slice(MAX_UNREADABLE_LISTED);
  const kind = rest.every((u) => u.kind === rest[0].kind) ? rest[0].kind : 'various';
  return [...all.slice(0, MAX_UNREADABLE_LISTED), { kind, reason: `${rest.length} more unreadable signals not listed` }];
}

/**
 * Counts a signal and lists it while there is room. Past the cap the outcome still comes from every signal,
 * so an AI claim of a strength the list does not show yet is listed even then, and the report says that not
 * all signals are listed.
 */
function addSignal(scan: Scan, signal: Signal): void {
  scan.read++;
  if (signal.ai_claim) scan.claimed = true;
  const strength = signal.ai_claim ? String(signal.claim_strength) : undefined;
  if (scan.signals.length < MAX_SIGNALS_LISTED) {
    scan.signals.push(signal);
    if (strength !== undefined) scan.strengthsListed.add(strength);
    return;
  }
  scan.warnings.add('signals_not_all_listed');
  // A claim of a strength the list does not show yet is listed past the cap (two strengths exist), so
  // the outcome and the summary, which is built from the listed claims, still match what was read.
  if (strength !== undefined && !scan.strengthsListed.has(strength)) {
    scan.signals.push(signal);
    scan.strengthsListed.add(strength);
  }
}

function addXmp(scan: Scan, packet: Uint8Array): void {
  const r = readXmp(packet);
  if (!r.ok) {
    scan.unreadable.push({ kind: 'xmp', reason: r.reason });
    return;
  }
  for (const value of r.sourceTypes) {
    const c = classifySourceType(value);
    addSignal(scan, c.ai ? { type: 'xmp', ai_claim: true, claim_strength: 'unsigned', claim_kind: c.kind } : { type: 'xmp', ai_claim: false });
    collect(scan, value);
  }
  if (r.remoteManifest) {
    addSignal(scan, { type: 'xmp', ai_claim: false, description: 'XMP packet refers to a remote manifest.' });
    scan.warnings.add(REMOTE_MANIFEST_NOTE);
  }
}

function addManifest(scan: Scan, store: Uint8Array): void {
  const r = readManifestStore(store);
  if (!r.ok) {
    scan.unreadable.push({ kind: 'c2pa', reason: r.reason });
    return;
  }
  let kind: ClaimKind | undefined;
  for (const value of r.sourceTypes) {
    const c = classifySourceType(value);
    if (c.ai && kind === undefined) kind = c.kind;
    collect(scan, value);
  }
  const base: Signal = { type: 'c2pa', ai_claim: kind !== undefined, validation: noValidation.validate(store).validation, description: C2PA_SIGNAL_DESCRIPTION };
  addSignal(scan, kind !== undefined ? { ...base, claim_strength: 'c2pa_not_validated', claim_kind: kind } : base);
  if (r.ingredientsPresent) scan.warnings.add('ingredients_not_scanned');
}

function addGeneratorChunk(scan: Scan, key: string, value: string): void {
  if (!recogniseGenerator(key, value)) return;
  addSignal(scan, { type: 'png-text', ai_claim: true, claim_strength: 'unsigned', claim_kind: 'generator_chunk' });
  collect(scan, value);
}

/** The key of a text chunk, read without inflating anything; empty when it has no terminator. */
function keyOf(data: Uint8Array): string {
  const end = data.indexOf(0);
  return end < 1 || end > 79 ? '' : Buffer.from(data.buffer, data.byteOffset, end).toString('latin1');
}

function scanPng(scan: Scan, walk: WalkResult<ReturnType<typeof walkPng>['items'][number]>): void {
  for (const c of walk.items) {
    if (c.type === 'caBX') {
      addManifest(scan, c.data);
      continue;
    }
    const t = readTextChunk(c.type, c.data, scan.budget);
    if (!t.ok) {
      if (t.reason === INFLATE_BUDGET_REASON) {
        scan.warnings.add('scan_incomplete');
        scan.unreadable.push({ kind: c.type === 'iTXt' && keyOf(c.data) === XMP_PNG_KEY ? 'xmp' : 'png-text', reason: t.reason });
      } else {
        scan.unreadable.push({ kind: 'png-text', reason: t.reason });
      }
    } else if (c.type === 'iTXt' && t.key === XMP_PNG_KEY) {
      addXmp(scan, Uint8Array.from(Buffer.from(t.value, 'utf8')));
    } else {
      addGeneratorChunk(scan, t.key, t.value);
    }
  }
}

function scanJpeg(scan: Scan, walk: WalkResult<JpegItem>): void {
  // Each box instance is joined and read on its own, at the position of its first fragment.
  const groups = new Map<number, JpegJumbf[]>();
  for (const item of walk.items) {
    if (item.kind !== 'jumbf') continue;
    const g = groups.get(item.instance);
    if (g) g.push(item);
    else groups.set(item.instance, [item]);
  }
  const done = new Set<number>();
  for (const item of walk.items) {
    if (item.kind === 'xmp') {
      addXmp(scan, item.data);
    } else if (!done.has(item.instance)) {
      done.add(item.instance);
      const joined = reassembleJumbf(groups.get(item.instance) ?? []);
      if (joined.ok && joined.stores.length === 1) addManifest(scan, joined.stores[0]);
      else scan.unreadable.push({ kind: 'c2pa', reason: joined.ok ? 'manifest fragments could not be joined' : joined.reason });
    }
  }
}

function run(bytes: Uint8Array): ProvenanceReport {
  if (!(bytes instanceof Uint8Array)) return invalid('input is not a byte array');
  if (bytes.length > MAX_FILE_BYTES) return reportForTooLarge(bytes.length);
  const format = sniff(bytes);
  if (format === 'empty') return invalid('empty file');
  if (format === 'unsupported') return invalid('unsupported format: only PNG and JPEG files are read');

  const scan = newScan();
  let walk: WalkResult<unknown> | undefined;
  let threw = false;
  try {
    if (format === 'png') {
      const w = walkPng(bytes);
      walk = w;
      scanPng(scan, w);
    } else {
      const w = walkJpeg(bytes);
      walk = w;
      scanJpeg(scan, w);
    }
  } catch {
    threw = true;
  }
  if (walk) for (const w of walk.warnings) scan.warnings.add(w);

  const read = scan.read;
  if (threw && read === 0) return invalid('the file could not be assessed');
  if (walk?.error !== undefined && read === 0) {
    return buildReport({ outcome: 'invalid', reason: walk.error, unreadable: listUnreadable(scan.unreadable), warnings: orderWarnings(scan.warnings) });
  }
  if (threw || walk?.error !== undefined) scan.warnings.add('scan_incomplete');
  const outcome = scan.claimed ? 'ai_claim_in_metadata' : read > 0 ? 'metadata_without_ai_claim' : 'no_provenance_found';
  return buildReport({ outcome, signals: scan.signals, unreadable: listUnreadable(scan.unreadable), warnings: orderWarnings(scan.warnings), untrusted: scan.untrusted });
}

function orderWarnings(set: Set<string>): string[] {
  const known = WARNING_ORDER.filter((w) => set.has(w));
  const other = [...set].filter((w) => !WARNING_ORDER.includes(w)).sort();
  return [...known, ...other];
}

/** The one public entry. Always returns exactly one report and never throws. */
export function assess(bytes: Uint8Array): ProvenanceReport {
  try {
    return run(bytes);
  } catch {
    return invalid('the file could not be assessed');
  }
}
