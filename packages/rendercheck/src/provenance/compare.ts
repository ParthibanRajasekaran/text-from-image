/**
 * The comparison of two provenance reports. It is a pure function of the two reports: it imports
 * only ./report, never touches a file and never makes a network call.
 */
import { NOTICE, PROHIBITED_USES, type ClaimKind, type ClaimStrength, type Outcome, type ProvenanceReport, type Signal, type SignalType } from './report';

const COMPARISON_REPORT_VERSION = 1 as const;

export type Headline = 'survived' | 'changed' | 'lost' | 'nothing_to_preserve';
export type SignalChangeKind = 'kept' | 'changed' | 'lost' | 'added';
export type ComparedField = 'ai_claim' | 'claim_kind' | 'claim_strength';

/** One side of a signal entry: only the fields the comparison uses, never text from the file. */
export interface SignalSide {
  ai_claim: boolean;
  claim_kind?: ClaimKind;
  claim_strength?: ClaimStrength;
}

export interface SignalChange {
  change: SignalChangeKind;
  type: SignalType;
  original?: SignalSide;
  processed?: SignalSide;
  /** Present on `changed` entries: the names of the fields that are unequal. */
  differs?: ComparedField[];
}

export interface ComparisonReport {
  report_type: 'provenance_comparison';
  report_version: typeof COMPARISON_REPORT_VERSION;
  headline: Headline;
  conclusive: false;
  summary: string;
  notice: string;
  prohibited_uses: string;
  original: { outcome: Outcome };
  processed: { outcome: Outcome };
  signals: SignalChange[];
  warnings: string[];
}

/** Returned instead of a report when a side is unusable. The original is named first. */
export interface CompareFailure {
  ok: false;
  side: 'original' | 'processed';
  reason: string;
}

/** One warning for each side and each kind of doubt, so that `lost` and `nothing_to_preserve` are not read as complete. */
function warningsOf(original: CleanReport, processed: CleanReport): string[] {
  const out: string[] = [];
  if (original.scanIncomplete) out.push('original_scan_incomplete');
  if (processed.scanIncomplete) out.push('processed_scan_incomplete');
  if (original.unreadable) out.push('original_unreadable_signals');
  if (processed.unreadable) out.push('processed_unreadable_signals');
  return out;
}

/** The summary of each headline. Fixed text: nothing from a file is ever put into it. */
const SUMMARIES: Record<Headline, string> = {
  survived: 'Every AI claim in the original metadata is still present in the processed file. This compares metadata only and says nothing about how either image was made.',
  changed:
    'The processed file does not carry every AI claim of the original in the same way. See signals. This compares metadata only and says nothing about how either image was made.',
  lost: 'The original metadata made an AI claim and the processed file carries none. Metadata is often dropped when images are resized or re-encoded. This compares metadata only and says nothing about how either image was made.',
  nothing_to_preserve: 'The original made no AI claim in its metadata, so there was nothing to preserve. This says nothing about how either image was made.',
};

const COMPARED_FIELDS: readonly ComparedField[] = ['ai_claim', 'claim_kind', 'claim_strength'];

/** The fields the comparison uses, copied one by one so that no other text of a signal can follow. */
function sideOf(s: Signal): SignalSide {
  const side: SignalSide = { ai_claim: s.ai_claim };
  if (s.claim_kind !== undefined) side.claim_kind = s.claim_kind;
  if (s.claim_strength !== undefined) side.claim_strength = s.claim_strength;
  return side;
}

const OUTCOMES: readonly string[] = ['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found', 'invalid'];
const SIGNAL_TYPES: readonly string[] = ['c2pa', 'xmp', 'png-text'];
const CLAIM_KINDS: readonly string[] = ['generated', 'composited_or_edited', 'generator_chunk'];
const CLAIM_STRENGTHS: readonly string[] = ['unsigned', 'c2pa_not_validated'];

const malformed = (): never => {
  throw new TypeError('compareReports needs two provenance reports');
};

/** A clean copy of one signal: only closed-set values and a boolean are kept, anything else throws. */
function cleanSignal(raw: unknown): Signal {
  if (typeof raw !== 'object' || raw === null) return malformed();
  const r = raw as Record<string, unknown>;
  if (typeof r.type !== 'string' || !SIGNAL_TYPES.includes(r.type) || typeof r.ai_claim !== 'boolean') return malformed();
  const s: Signal = { type: r.type as SignalType, ai_claim: r.ai_claim };
  if (r.claim_kind !== undefined) {
    if (typeof r.claim_kind !== 'string' || !CLAIM_KINDS.includes(r.claim_kind)) return malformed();
    s.claim_kind = r.claim_kind as ClaimKind;
  }
  if (r.claim_strength !== undefined) {
    if (typeof r.claim_strength !== 'string' || !CLAIM_STRENGTHS.includes(r.claim_strength)) return malformed();
    s.claim_strength = r.claim_strength as ClaimStrength;
  }
  return s;
}

interface CleanReport {
  outcome: Outcome;
  reason: string;
  signals: Signal[];
  scanIncomplete: boolean;
  unreadable: boolean;
}

/** Checks a report against the closed sets and keeps only what the comparison uses. */
function clean(raw: unknown): CleanReport {
  if (typeof raw !== 'object' || raw === null) return malformed();
  const r = raw as Record<string, unknown>;
  if (typeof r.outcome !== 'string' || !OUTCOMES.includes(r.outcome)) return malformed();
  if (!Array.isArray(r.signals) || !Array.isArray(r.warnings) || !Array.isArray(r.unreadable_signals)) return malformed();
  if (r.reason !== undefined && typeof r.reason !== 'string') return malformed();
  return {
    outcome: r.outcome as Outcome,
    reason: (r.reason as string | undefined) ?? '',
    signals: r.signals.map(cleanSignal),
    // a report that lists only some of its signals cannot support a complete comparison either
    scanIncomplete: r.warnings.includes('scan_incomplete') || r.warnings.includes('signals_not_all_listed'),
    unreadable: r.unreadable_signals.length > 0,
  };
}

const fullKey = (s: Signal): string => JSON.stringify([s.type, s.ai_claim, s.claim_kind ?? null, s.claim_strength ?? null]);

/** Lowest-first queues of indices, so the first unused partner is found without scanning. */
class Queues {
  private lists = new Map<string, number[]>();
  private heads = new Map<string, number>();
  add(key: string, index: number): void {
    const l = this.lists.get(key);
    if (l) l.push(index);
    else this.lists.set(key, [index]);
  }
  /** The lowest index under `key` that is not taken, or -1. */
  next(key: string, taken: readonly boolean[]): number {
    const l = this.lists.get(key);
    if (!l) return -1;
    let h = this.heads.get(key) ?? 0;
    while (h < l.length && taken[l[h]]) h++;
    this.heads.set(key, h);
    return h < l.length ? l[h] : -1;
  }
}

/**
 * Three passes, each taking signals in file order. Pass 1 pairs signals that agree on every
 * compared field (kept). Pass 2 pairs what is left by type (changed). Pass 3 leaves the rest as
 * lost (original) or added (processed). Entries follow the original's file order, then the added
 * signals in the processed file's order. Work is linear in the number of signals.
 */
function matchSignals(original: readonly Signal[], processed: readonly Signal[]): SignalChange[] {
  const partner: Array<{ index: number; change: 'kept' | 'changed' } | undefined> = original.map(() => undefined);
  const taken = processed.map(() => false);
  const byFull = new Queues();
  const byType = new Queues();
  processed.forEach((p, j) => {
    byFull.add(fullKey(p), j);
    byType.add(p.type, j);
  });

  original.forEach((o, i) => {
    const j = byFull.next(fullKey(o), taken);
    if (j >= 0) {
      taken[j] = true;
      partner[i] = { index: j, change: 'kept' };
    }
  });
  original.forEach((o, i) => {
    if (partner[i]) return;
    const j = byType.next(o.type, taken);
    if (j >= 0) {
      taken[j] = true;
      partner[i] = { index: j, change: 'changed' };
    }
  });

  const entries: SignalChange[] = original.map((o, i) => {
    const m = partner[i];
    if (!m) return { change: 'lost', type: o.type, original: sideOf(o) };
    const p = processed[m.index];
    const entry: SignalChange = { change: m.change, type: o.type, original: sideOf(o), processed: sideOf(p) };
    if (m.change === 'changed') entry.differs = COMPARED_FIELDS.filter((f) => o[f] !== p[f]);
    return entry;
  });
  processed.forEach((p, j) => {
    if (!taken[j]) entries.push({ change: 'added', type: p.type, processed: sideOf(p) });
  });
  return entries;
}

/**
 * The headline, by these rules in this order: no AI claim in the original gives
 * `nothing_to_preserve`; no AI claim in the processed file gives `lost`; every AI claim of the
 * original kept gives `survived`; anything else gives `changed`.
 */
function headlineOf(original: readonly Signal[], processed: readonly Signal[], signals: readonly SignalChange[]): Headline {
  if (!original.some((s) => s.ai_claim)) return 'nothing_to_preserve';
  if (!processed.some((s) => s.ai_claim)) return 'lost';
  const claimKept = signals.every((c) => !c.original?.ai_claim || c.change === 'kept');
  return claimKept ? 'survived' : 'changed';
}

export function compareReports(originalReport: ProvenanceReport, processedReport: ProvenanceReport): ComparisonReport | CompareFailure {
  // A malformed report throws a TypeError before anything is copied from it.
  // Reading a hostile object can itself throw (for example from a getter), so any error becomes the fixed one.
  let original: CleanReport;
  let processed: CleanReport;
  try {
    original = clean(originalReport);
    processed = clean(processedReport);
  } catch {
    throw new TypeError('compareReports needs two provenance reports');
  }
  // An unusable side gives no comparison. The original is named first when both are unusable.
  if (original.outcome === 'invalid') return { ok: false, side: 'original', reason: original.reason };
  if (processed.outcome === 'invalid') return { ok: false, side: 'processed', reason: processed.reason };
  const signals = matchSignals(original.signals, processed.signals);
  const headline = headlineOf(original.signals, processed.signals, signals);
  return {
    report_type: 'provenance_comparison',
    report_version: COMPARISON_REPORT_VERSION,
    headline,
    conclusive: false,
    summary: SUMMARIES[headline],
    notice: NOTICE,
    prohibited_uses: PROHIBITED_USES,
    original: { outcome: original.outcome },
    processed: { outcome: processed.outcome },
    signals,
    warnings: warningsOf(original, processed),
  };
}
