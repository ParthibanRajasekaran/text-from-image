/**
 * The comparison of two provenance reports. It is a pure function of the two reports: it imports
 * only ./report, never touches a file and never makes a network call.
 */
import { NOTICE, PROHIBITED_USES, type ClaimKind, type ClaimStrength, type Outcome, type ProvenanceReport, type Signal, type SignalType } from './report';

export const COMPARISON_REPORT_VERSION = 1 as const;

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
function warningsOf(original: ProvenanceReport, processed: ProvenanceReport): string[] {
  const incomplete = (r: ProvenanceReport) => r.warnings.includes('scan_incomplete');
  const unreadable = (r: ProvenanceReport) => r.unreadable_signals.length > 0;
  const out: string[] = [];
  if (incomplete(original)) out.push('original_scan_incomplete');
  if (incomplete(processed)) out.push('processed_scan_incomplete');
  if (unreadable(original)) out.push('original_unreadable_signals');
  if (unreadable(processed)) out.push('processed_unreadable_signals');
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

const sameSignal = (a: Signal, b: Signal): boolean => a.type === b.type && COMPARED_FIELDS.every((f) => a[f] === b[f]);

/**
 * Three passes, each taking signals in file order. Pass 1 pairs signals that agree on every
 * compared field (kept). Pass 2 pairs what is left by type (changed). Pass 3 leaves the rest as
 * lost (original) or added (processed). Entries follow the original's file order, then the added
 * signals in the processed file's order.
 */
function matchSignals(original: readonly Signal[], processed: readonly Signal[]): SignalChange[] {
  const partner: Array<{ index: number; change: 'kept' | 'changed' } | undefined> = original.map(() => undefined);
  const taken = processed.map(() => false);

  original.forEach((o, i) => {
    const j = processed.findIndex((p, k) => !taken[k] && sameSignal(o, p));
    if (j >= 0) {
      taken[j] = true;
      partner[i] = { index: j, change: 'kept' };
    }
  });
  original.forEach((o, i) => {
    if (partner[i]) return;
    const j = processed.findIndex((p, k) => !taken[k] && p.type === o.type);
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

export function compareReports(original: ProvenanceReport, processed: ProvenanceReport): ComparisonReport | CompareFailure {
  // An unusable side gives no comparison. The original is named first when both are unusable.
  if (original.outcome === 'invalid') return { ok: false, side: 'original', reason: original.reason ?? '' };
  if (processed.outcome === 'invalid') return { ok: false, side: 'processed', reason: processed.reason ?? '' };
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
