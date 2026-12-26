/** Small helpers for the comparison tests. */
import { checkProvenance, compareReports, type ComparisonReport, type CompareFailure, type ProvenanceReport, type Signal } from '../../../src/provenance';
import { buildReport } from '../../../src/provenance/report';

/** Compares two files by reading each with the provenance reader first. */
export function compareBytes(original: Uint8Array, processed: Uint8Array): ComparisonReport | CompareFailure {
  return compareReports(checkProvenance(original), checkProvenance(processed));
}

/** Like compareBytes, but fails the test when the result is a failure. */
export function reportOf(original: Uint8Array, processed: Uint8Array): ComparisonReport {
  const r = compareBytes(original, processed);
  if ('ok' in r) throw new Error(`expected a comparison report, got a failure on the ${r.side}: ${r.reason}`);
  return r;
}

/** A hand-made provenance report: the outcome follows from the signals. */
export function made(signals: Signal[] = [], extra: { warnings?: string[]; unreadable?: Array<{ kind: string; reason: string }> } = {}): ProvenanceReport {
  const outcome = signals.some((s) => s.ai_claim) ? 'ai_claim_in_metadata' : signals.length ? 'metadata_without_ai_claim' : 'no_provenance_found';
  return buildReport({ outcome, signals, warnings: extra.warnings, unreadable: extra.unreadable });
}

/** A hand-made report for an unusable file. */
export const unusable = (reason: string): ProvenanceReport => buildReport({ outcome: 'invalid', reason });

export const xmpClaim = (kind: 'generated' | 'composited_or_edited' = 'generated'): Signal => ({ type: 'xmp', ai_claim: true, claim_strength: 'unsigned', claim_kind: kind });
export const c2paClaim = (kind: 'generated' | 'composited_or_edited' = 'generated'): Signal => ({
  type: 'c2pa',
  ai_claim: true,
  claim_strength: 'c2pa_not_validated',
  claim_kind: kind,
  validation: 'not_performed',
});
export const textClaim = (): Signal => ({ type: 'png-text', ai_claim: true, claim_strength: 'unsigned', claim_kind: 'generator_chunk' });
export const plain = (type: Signal['type']): Signal => ({ type, ai_claim: false });
