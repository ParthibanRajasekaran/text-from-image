/** Task 2.1: PNG and container fixtures. Each is built from code, so it is the same every time. */
import { DAMAGED_DEFLATE, idat, ihdr, png, simplePng, textChunk, ztxtRaw } from '../builders/png';
import { concat, latin1, u32 } from '../builders/bytes';
import { comfyPrompt } from '../builders/generators';
import type { Fixture } from './types';

const textFile = Uint8Array.from(Buffer.from('This is a text note.\nIt is not an image.\n'));
const gif = Uint8Array.from([...Buffer.from('GIF89a', 'latin1'), 0x01, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x3b]);

export function pngFixtures(): Fixture[] {
  const aiChunk = textChunk('prompt', comfyPrompt());
  return [
    { name: 'stripped', fileName: 'photo.png', bytes: simplePng(), expected: { outcome: 'no_provenance_found' } },
    { name: 'gif', fileName: 'photo.gif', bytes: gif, expected: { outcome: 'invalid', reason: 'unsupported format' } },
    { name: 'empty', fileName: 'photo.png', bytes: new Uint8Array(0), expected: { outcome: 'invalid', reason: 'empty file' } },
    { name: 'text-named-png', fileName: 'photo.png', bytes: textFile, expected: { outcome: 'invalid', reason: 'unsupported format' } },
    { name: 'png-named-txt', fileName: 'photo.txt', bytes: simplePng(), expected: { outcome: 'no_provenance_found' } },
    {
      // A chunk that says it is far longer than the file, before any text chunk.
      name: 'bad-chunk-length',
      fileName: 'photo.png',
      bytes: concat(png([ihdr()]), u32(0x7fffffff), latin1('tEXt'), latin1('short')),
      expected: { outcome: 'invalid', reason: 'malformed container' },
    },
    {
      name: 'after-iend',
      fileName: 'photo.png',
      bytes: simplePng({ trailing: latin1('extra bytes after the end of the image') }),
      expected: { outcome: 'no_provenance_found', warnings: ['trailing_data'] },
    },
    {
      name: 'late-text-chunk',
      fileName: 'photo.png',
      bytes: simplePng({ afterImage: [aiChunk] }),
      expected: { outcome: 'ai_claim_in_metadata', claims: [{ type: 'png-text', strength: 'unsigned', kind: 'generator_chunk' }] },
    },
    {
      // Cleanly ends between chunks, with a claim and no IEND.
      name: 'png-no-iend-claim',
      fileName: 'photo.png',
      bytes: png([ihdr(), aiChunk, idat()]),
      expected: { outcome: 'ai_claim_in_metadata', warnings: ['scan_incomplete'], claims: [{ type: 'png-text', strength: 'unsigned', kind: 'generator_chunk' }] },
    },
    {
      // The prompt chunk is intact, then the file is cut inside the image data chunk header.
      name: 'png-truncated-after-claim',
      fileName: 'photo.png',
      bytes: concat(png([ihdr(), aiChunk]), idat().subarray(0, 6)),
      expected: { outcome: 'ai_claim_in_metadata', warnings: ['scan_incomplete'], claims: [{ type: 'png-text', strength: 'unsigned', kind: 'generator_chunk' }] },
    },
    {
      // Only a damaged text chunk comes before the cut, so no signal was read.
      name: 'png-truncated-after-unreadable',
      fileName: 'photo.png',
      bytes: concat(png([ihdr(), ztxtRaw('prompt', DAMAGED_DEFLATE)]), idat().subarray(0, 6)),
      expected: { outcome: 'invalid', reason: 'malformed container' },
    },
    {
      name: 'pixels-a',
      fileName: 'a.png',
      bytes: simplePng({ before: [aiChunk], pixel: [255, 0, 0] }),
      expected: { outcome: 'ai_claim_in_metadata', claims: [{ type: 'png-text', strength: 'unsigned', kind: 'generator_chunk' }] },
    },
    {
      name: 'pixels-b',
      fileName: 'b.png',
      bytes: simplePng({ before: [aiChunk], pixel: [0, 0, 255] }),
      expected: { outcome: 'ai_claim_in_metadata', claims: [{ type: 'png-text', strength: 'unsigned', kind: 'generator_chunk' }] },
    },
  ];
}
