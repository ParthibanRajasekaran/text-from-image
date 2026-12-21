export type Outcome = 'ai_claim_in_metadata' | 'metadata_without_ai_claim' | 'no_provenance_found' | 'invalid';

/** What the reader must report for a fixture. Only the fields a test needs are given. */
export interface Expected {
  outcome: Outcome;
  reason?: string;
  warnings?: string[];
  /** Plain notes the report must carry, such as the remote manifest note. */
  notes?: string[];
  unreadableSignals?: string[];
  claims?: Array<{ type: 'c2pa' | 'xmp' | 'png-text'; strength: 'unsigned' | 'c2pa_not_validated'; kind: 'generated' | 'composited_or_edited' | 'generator_chunk' }>;
}

export interface Fixture {
  name: string;
  /** The name the file would have on disk. The reader must ignore it. */
  fileName: string;
  bytes: Uint8Array;
  expected: Expected;
}
