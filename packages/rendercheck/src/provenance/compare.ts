/**
 * The comparison of two provenance reports. It is a pure function of the two reports: it imports
 * only ./report, never touches a file and never makes a network call.
 */
import { NOTICE, PROHIBITED_USES, type ClaimKind, type ClaimStrength, type Outcome, type ProvenanceReport, type SignalType } from './report';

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

/** The summary of each headline. Fixed text: nothing from a file is ever put into it. */
const SUMMARIES: Record<Headline, string> = {
  survived: 'Every AI claim in the original metadata is still made by the processed file. This compares metadata only and says nothing about how either image was made.',
  changed:
    'The processed file does not make every AI claim of the original in the same way. See signals. This compares metadata only and says nothing about how either image was made.',
  lost: 'The original metadata made an AI claim and the processed file makes none. Metadata is often dropped when images are resized or re-encoded. This compares metadata only and says nothing about how either image was made.',
  nothing_to_preserve: 'The original made no AI claim in its metadata, so there was nothing to preserve. This says nothing about how either image was made.',
};

export function compareReports(original: ProvenanceReport, processed: ProvenanceReport): ComparisonReport | CompareFailure {
  const headline: Headline = 'nothing_to_preserve';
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
    signals: [],
    warnings: [],
  };
}
