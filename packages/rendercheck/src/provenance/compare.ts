/**
 * The comparison of two provenance reports. It is a pure function of the two reports: it imports
 * only ./report, never touches a file and never makes a network call.
 */
import type { ClaimKind, ClaimStrength, Outcome, ProvenanceReport, SignalType } from './report';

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

export function compareReports(_original: ProvenanceReport, _processed: ProvenanceReport): ComparisonReport | CompareFailure {
  throw new Error('compareReports is not implemented yet');
}
