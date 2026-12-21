export type Outcome = 'ai_claim_in_metadata' | 'metadata_without_ai_claim' | 'no_provenance_found' | 'invalid';

/** What the reader must report for a fixture. Only the fields a test needs are given. */
export interface Expected {
  outcome: Outcome;
  /** Text the report's reason must contain. */
  reason?: string;
  warnings?: string[];
  /** Plain notes the report must carry, such as the remote manifest note. */
  notes?: string[];
  /** How many signals the report must list in all, when it must list more than the AI claims. */
  signalCount?: number;
  /** What the report must say about untrusted text, for the fixtures that test the caps. */
  untrusted?: { firstEntryChars?: number; firstEntryTruncated?: boolean; totalChars?: number; totalTruncated?: boolean };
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
