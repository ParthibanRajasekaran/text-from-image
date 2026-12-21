/** Task 2.3: fixtures that sit on or over the limits. */
import zlib from 'node:zlib';
import { DAMAGED_DEFLATE, simplePng, textChunk, ztxtRaw } from '../builders/png';
import { MAX_CHUNKS, MAX_UNTRUSTED_VALUE_CHARS } from '../../../src/provenance/limits';
import type { Expected, Fixture } from './types';

const nothingExtra: Expected = { outcome: 'no_provenance_found' };
const aiClaim: Expected = { outcome: 'ai_claim_in_metadata', claims: [{ type: 'png-text', strength: 'unsigned', kind: 'generator_chunk' }] };

/** An Automatic1111 settings text of exactly `chars` characters, ending in a real settings line. */
function parametersOf(chars: number): string {
  const tail = 'Steps: 1, Sampler: x';
  return `${'p'.repeat(chars - tail.length - 1)}\n${tail}`;
}

const aiOne = (untrusted: NonNullable<Expected['untrusted']>): Expected => ({ ...aiClaim, untrusted });

export function limitFixtures(): Fixture[] {
  const png = (name: string, chunks: Uint8Array[], expected: Expected): Fixture => ({ name, fileName: `${name}.png`, bytes: simplePng({ before: chunks }), expected });
  // 1,500,000 zero bytes: well over the 1 MiB text limit once inflated, about 1.5 KiB deflated.
  const bomb = Uint8Array.from(zlib.deflateSync(Buffer.alloc(1_500_000), { level: 9 }));
  const manyChunks = Array.from({ length: MAX_CHUNKS + 1 }, (_, i) => textChunk('note', `n${i}`));

  return [
    png('ztxt-damaged', [ztxtRaw('prompt', DAMAGED_DEFLATE)], { outcome: 'no_provenance_found', unreadableSignals: ['png-text'] }),
    png('text-bomb', [ztxtRaw('prompt', bomb)], { outcome: 'no_provenance_found', unreadableSignals: ['png-text'] }),
    png('many-chunks', manyChunks, { outcome: 'no_provenance_found', warnings: ['scan_incomplete'] }),
    png('many-chunks-10000', Array.from({ length: MAX_CHUNKS - 3 }, (_, i) => textChunk('note', `n${i}`)), nothingExtra),
    png('value-512', [textChunk('parameters', parametersOf(MAX_UNTRUSTED_VALUE_CHARS))], aiOne({ firstEntryChars: 512, firstEntryTruncated: false, totalTruncated: false })),
    png('value-100000', [textChunk('parameters', parametersOf(100_000))], aiOne({ firstEntryChars: 512, firstEntryTruncated: true, totalTruncated: false })),
    png('values-20x512', Array.from({ length: 20 }, () => textChunk('parameters', parametersOf(MAX_UNTRUSTED_VALUE_CHARS))), aiOne({ totalChars: 4096, totalTruncated: true })),
  ];
}
