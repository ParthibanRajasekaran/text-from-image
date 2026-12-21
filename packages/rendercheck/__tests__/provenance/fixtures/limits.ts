/** Task 2.3: fixtures that sit on or over the limits. */
import zlib from 'node:zlib';
import { chunk, simplePng, textChunk } from '../builders/png';
import { concat, latin1 } from '../builders/bytes';
import { comfyPrompt } from '../builders/generators';
import { MAX_CHUNKS, MAX_UNTRUSTED_VALUE_CHARS } from '../../../src/provenance/limits';
import type { Expected, Fixture } from './types';

const aiClaim: Expected = { outcome: 'ai_claim_in_metadata', claims: [{ type: 'png-text', strength: 'unsigned', kind: 'generator_chunk' }] };

/** A zTXt chunk with a given keyword and already-built compressed bytes. */
const ztxtRaw = (key: string, compressed: Uint8Array): Uint8Array => chunk('zTXt', concat(latin1(key), Uint8Array.of(0, 0), compressed));

/** A ComfyUI prompt with twenty text nodes of MAX_UNTRUSTED_VALUE_CHARS characters each. */
function twentyLongTexts(): string {
  const nodes: Record<string, unknown> = { '3': { class_type: 'KSampler', inputs: { seed: 1, steps: 20 } } };
  for (let i = 0; i < 20; i++) nodes[String(10 + i)] = { class_type: 'CLIPTextEncode', inputs: { text: String.fromCharCode(97 + (i % 26)).repeat(MAX_UNTRUSTED_VALUE_CHARS) } };
  return JSON.stringify(nodes);
}

export function limitFixtures(): Fixture[] {
  const png = (name: string, chunks: Uint8Array[], expected: Expected): Fixture => ({ name, fileName: `${name}.png`, bytes: simplePng({ before: chunks }), expected });
  // A valid zlib header followed by bytes that are not a valid deflate block.
  const damaged = Uint8Array.of(0x78, 0x9c, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff);
  // 1,500,000 zero bytes: well over the 1 MiB text limit once inflated, about 1.5 KiB deflated.
  const bomb = Uint8Array.from(zlib.deflateSync(Buffer.alloc(1_500_000), { level: 9 }));
  const manyChunks = Array.from({ length: MAX_CHUNKS + 1 }, (_, i) => textChunk('note', `n${i}`));

  return [
    png('ztxt-damaged', [ztxtRaw('prompt', damaged)], { outcome: 'no_provenance_found', unreadableSignals: ['png-text'] }),
    png('text-bomb', [ztxtRaw('prompt', bomb)], { outcome: 'no_provenance_found', unreadableSignals: ['png-text'] }),
    png('many-chunks', manyChunks, { outcome: 'no_provenance_found', warnings: ['scan_incomplete'] }),
    png('value-512', [textChunk('prompt', comfyPrompt('a'.repeat(MAX_UNTRUSTED_VALUE_CHARS)))], aiClaim),
    png('value-100000', [textChunk('prompt', comfyPrompt('b'.repeat(100_000)))], aiClaim),
    png('values-20x512', [textChunk('prompt', twentyLongTexts())], aiClaim),
  ];
}
