/**
 * Tasks 6.1 and 6.2 of the add-ai-image-provenance change: the tEXt, zTXt and iTXt readers with
 * the capped inflate, and recognition of the generator formats.
 */
import { describe, expect, it } from 'vitest';
import zlib from 'node:zlib';
import { readChunks } from './builders/png';
import { a1111Parameters, comfyPrompt, comfyWorkflow } from './builders/generators';
import { textFixtures } from './fixtures/text';
import { limitFixtures } from './fixtures/limits';
import { MAX_TEXT_VALUE_BYTES } from '../../src/provenance/limits';
import { readTextChunk, recogniseGenerator, type GeneratorMatch, type TextRead } from '../../src/provenance/pngtext';

type Kind = 'tEXt' | 'zTXt' | 'iTXt';
const fixtures = [...textFixtures(), ...limitFixtures()];

/** Runs every text chunk of a fixture through the reader and the recogniser, as the container will. */
function scan(name: string): Array<{ read: TextRead; match: GeneratorMatch }> {
  const f = fixtures.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return readChunks(f.bytes)
    .chunks.filter((c) => ['tEXt', 'zTXt', 'iTXt'].includes(c.type))
    .map((c) => {
      const read = readTextChunk(c.type as Kind, c.data);
      return { read, match: read.ok ? recogniseGenerator(read.key, read.value) : null };
    });
}

const b = (...parts: Array<string | number[] | Uint8Array>): Uint8Array =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...Buffer.from(p, 'latin1')] : [...p])));
const deflate = (s: string | Buffer): number[] => [...zlib.deflateSync(s)];
const reason = (r: TextRead): string => (r.ok ? '' : r.reason);

describe('readTextChunk: fixtures', () => {
  it('ai-image-provenance: Compressed and international text chunks', () => {
    for (const name of ['comfy-prompt-ztxt', 'comfy-prompt-itxt', 'comfy-prompt-itxt-compressed']) {
      const [r] = scan(name);
      expect(r.read).toEqual({ ok: true, key: 'prompt', value: comfyPrompt() });
      expect(r.match).toEqual({ claim: true, format: 'comfyui-prompt' });
    }
  });

  it('reads UTF-8 text from iTXt', () => {
    const [r] = scan('a1111-itxt');
    expect(r.read.ok && r.read.value.startsWith('一只猫在沙发上\n')).toBe(true);
  });

  it('stops the decompression bomb and gives a reason', () => {
    const [r] = scan('text-bomb');
    expect(r.read.ok).toBe(false);
    expect(reason(r.read)).toBe('text chunk inflates past 1 MiB');
    expect(r.match).toBeNull();
  });

  it('reports a damaged zTXt chunk with a reason', () => {
    const [r] = scan('ztxt-damaged');
    expect(r.read).toEqual({ ok: false, reason: 'damaged compressed text' });
  });
});

describe('readTextChunk: structure', () => {
  it('reads tEXt as Latin-1', () => {
    expect(readTextChunk('tEXt', b('Title', [0], 'caf', [0xe9]))).toEqual({ ok: true, key: 'Title', value: 'café' });
  });

  it('accepts an empty tEXt value', () => {
    expect(readTextChunk('tEXt', b('k', [0]))).toEqual({ ok: true, key: 'k', value: '' });
  });

  it('keeps later zero bytes inside a tEXt value', () => {
    expect(readTextChunk('tEXt', b('k', [0], 'a', [0], 'b'))).toEqual({ ok: true, key: 'k', value: 'a\u0000b' });
  });

  it.each<Kind>(['tEXt', 'zTXt', 'iTXt'])('%s: empty data is unreadable', (kind) => {
    expect(readTextChunk(kind, new Uint8Array(0)).ok).toBe(false);
  });

  it.each<Kind>(['tEXt', 'zTXt', 'iTXt'])('%s: no null separator is unreadable', (kind) => {
    expect(readTextChunk(kind, b('prompt'))).toEqual({ ok: false, reason: 'text chunk has no key terminator' });
  });

  it.each<Kind>(['tEXt', 'zTXt', 'iTXt'])('%s: empty key is unreadable', (kind) => {
    expect(readTextChunk(kind, b([0], 'text'))).toEqual({ ok: false, reason: 'text chunk has an empty key' });
  });

  it.each<Kind>(['tEXt', 'zTXt', 'iTXt'])('%s: a 79 byte key is fine and an 80 byte key is not', (kind) => {
    const body = kind === 'tEXt' ? b([0], 'x') : kind === 'zTXt' ? b([0, 0], deflate('x')) : b([0, 0, 0, 0, 0], 'x');
    expect(readTextChunk(kind, b('k'.repeat(79), body))).toMatchObject({ ok: true, value: 'x' });
    expect(readTextChunk(kind, b('k'.repeat(80), body))).toEqual({ ok: false, reason: 'text chunk key is longer than 79 bytes' });
  });

  it('zTXt: missing compression method byte', () => {
    expect(readTextChunk('zTXt', b('k', [0]))).toEqual({ ok: false, reason: 'zTXt chunk has no compression method' });
  });

  it('zTXt: wrong compression method', () => {
    expect(readTextChunk('zTXt', b('k', [0, 1], deflate('x')))).toEqual({ ok: false, reason: 'zTXt chunk has an unknown compression method' });
  });

  it('zTXt: empty compressed stream is damaged', () => {
    expect(readTextChunk('zTXt', b('k', [0, 0]))).toEqual({ ok: false, reason: 'damaged compressed text' });
  });

  it('zTXt: truncated stream is damaged', () => {
    const z = deflate('hello hello hello hello');
    expect(readTextChunk('zTXt', b('k', [0, 0], z.slice(0, z.length - 6)))).toEqual({ ok: false, reason: 'damaged compressed text' });
  });

  it('zTXt: reads Latin-1 text', () => {
    expect(readTextChunk('zTXt', b('k', [0, 0], deflate(Buffer.from([0x63, 0xe9]))))).toEqual({ ok: true, key: 'k', value: 'cé' });
  });

  it('iTXt: missing compression bytes', () => {
    expect(readTextChunk('iTXt', b('k', [0]))).toEqual({ ok: false, reason: 'iTXt chunk has no compression bytes' });
    expect(readTextChunk('iTXt', b('k', [0, 0]))).toEqual({ ok: false, reason: 'iTXt chunk has no compression bytes' });
  });

  it('iTXt: missing language or translated keyword terminator', () => {
    expect(readTextChunk('iTXt', b('k', [0, 0, 0], 'en')).ok).toBe(false);
    expect(readTextChunk('iTXt', b('k', [0, 0, 0], 'en', [0], 'kw')).ok).toBe(false);
  });

  it('iTXt: unknown compression flag', () => {
    expect(readTextChunk('iTXt', b('k', [0, 2, 0, 0, 0], 'x'))).toEqual({ ok: false, reason: 'iTXt chunk has an unknown compression flag' });
  });

  it('iTXt: flag 1 with an unknown method', () => {
    expect(readTextChunk('iTXt', b('k', [0, 1, 1, 0, 0], deflate('x')))).toEqual({ ok: false, reason: 'iTXt chunk has an unknown compression method' });
  });

  it('iTXt: flag 1 with garbage is damaged', () => {
    expect(readTextChunk('iTXt', b('k', [0, 1, 0, 0, 0], 'this is not zlib'))).toEqual({ ok: false, reason: 'damaged compressed text' });
  });

  it('iTXt: flag 0 ignores the method byte and reads language and translated keyword', () => {
    expect(readTextChunk('iTXt', b('k', [0, 0, 7], 'en', [0], 'Schl', [0xc3, 0xbc], 'ssel', [0], 'h', [0xc3, 0xa9]))).toEqual({ ok: true, key: 'k', value: 'hé' });
  });

  it('iTXt: invalid UTF-8 is read with replacement characters', () => {
    expect(readTextChunk('iTXt', b('k', [0, 0, 0, 0, 0, 0xff, 0x41]))).toEqual({ ok: true, key: 'k', value: '�A' });
    expect(readTextChunk('iTXt', b('k', [0, 1, 0, 0, 0], deflate(Buffer.from([0xff, 0x41]))))).toEqual({ ok: true, key: 'k', value: '�A' });
  });

  it('works on a subarray of a larger buffer', () => {
    const whole = b('xxxx', 'k', [0], 'v', 'yyyy');
    expect(readTextChunk('tEXt', whole.subarray(4, 4 + 3))).toEqual({ ok: true, key: 'k', value: 'v' });
  });
});

describe('readTextChunk: the 1 MiB cap', () => {
  const MAX = MAX_TEXT_VALUE_BYTES;

  it('is 1 MiB', () => {
    expect(MAX).toBe(1048576);
  });

  it('tEXt: exactly the cap is read, one byte more is not', () => {
    expect(readTextChunk('tEXt', b('k', [0], 'a'.repeat(MAX)))).toMatchObject({ ok: true });
    expect(readTextChunk('tEXt', b('k', [0], 'a'.repeat(MAX + 1)))).toEqual({ ok: false, reason: 'text value is larger than 1 MiB' });
  });

  it('iTXt: exactly the cap is read, one byte more is not', () => {
    const head = b('k', [0, 0, 0, 0, 0]);
    expect(readTextChunk('iTXt', Uint8Array.from([...head, ...Buffer.alloc(MAX, 0x61)]))).toMatchObject({ ok: true });
    expect(readTextChunk('iTXt', Uint8Array.from([...head, ...Buffer.alloc(MAX + 1, 0x61)]))).toEqual({ ok: false, reason: 'text value is larger than 1 MiB' });
  });

  it('zTXt: exactly the cap inflates, one byte more does not', () => {
    const ok = readTextChunk('zTXt', b('k', [0, 0], deflate(Buffer.alloc(MAX, 0x61))));
    expect(ok.ok && ok.value.length).toBe(MAX);
    expect(readTextChunk('zTXt', b('k', [0, 0], deflate(Buffer.alloc(MAX + 1, 0x61))))).toEqual({ ok: false, reason: 'text chunk inflates past 1 MiB' });
  });

  it('iTXt compressed: exactly the cap inflates, one byte more does not', () => {
    const head = b('k', [0, 1, 0, 0, 0]);
    const ok = readTextChunk('iTXt', Uint8Array.from([...head, ...deflate(Buffer.alloc(MAX, 0x61))]));
    expect(ok.ok && ok.value.length).toBe(MAX);
    expect(readTextChunk('iTXt', Uint8Array.from([...head, ...deflate(Buffer.alloc(MAX + 1, 0x61))]))).toEqual({ ok: false, reason: 'text chunk inflates past 1 MiB' });
  });
});

describe('recogniseGenerator: ComfyUI prompt', () => {
  const yes = { claim: true, format: 'comfyui-prompt' };

  it('ai-image-provenance: ComfyUI prompt only', () => {
    const [r] = scan('comfy-prompt-only');
    expect(r.match).toEqual(yes);
  });

  it('ai-image-provenance: Empty prompt object', () => {
    const [r] = scan('comfy-prompt-empty-object');
    expect(r.read).toMatchObject({ ok: true, value: '{}' });
    expect(r.match).toBeNull();
  });

  it('ai-image-provenance: Prompt chunk that is not node JSON', () => {
    expect(scan('comfy-prompt-plain-text')[0].match).toBeNull();
  });

  it('a prompt with one node missing class_type is not a claim', () => {
    expect(scan('comfy-prompt-missing-class-type')[0].match).toBeNull();
  });

  it('the key is case sensitive', () => {
    expect(scan('comfy-prompt-wrong-case')[0].match).toBeNull();
    expect(recogniseGenerator('PROMPT', comfyPrompt())).toBeNull();
    expect(recogniseGenerator('prompt ', comfyPrompt())).toBeNull();
  });

  it('one node object with class_type is enough', () => {
    expect(recogniseGenerator('prompt', '{"1":{"class_type":"X"}}')).toEqual(yes);
  });

  it('every value must be an object, not just some', () => {
    expect(recogniseGenerator('prompt', '{"1":{"class_type":"X"},"2":"text"}')).toBeNull();
    expect(recogniseGenerator('prompt', '{"1":"text","2":{"class_type":"X"}}')).toBeNull();
    expect(recogniseGenerator('prompt', '{"1":{"class_type":"X"},"2":null}')).toBeNull();
    expect(recogniseGenerator('prompt', '{"1":{"class_type":"X"},"2":[{"class_type":"X"}]}')).toBeNull();
    expect(recogniseGenerator('prompt', '{"1":{"class_type":"X"},"2":{}}')).toBeNull();
  });

  it('every value must have class_type, whatever its value', () => {
    expect(recogniseGenerator('prompt', '{"1":{"class_type":null}}')).toEqual(yes);
    expect(recogniseGenerator('prompt', '{"1":{"classType":"X"}}')).toBeNull();
    expect(recogniseGenerator('prompt', '{"1":{"inputs":{"class_type":"X"}}}')).toBeNull();
  });

  it('a JSON array, string, number or null is not a prompt object', () => {
    for (const v of ['[{"class_type":"X"}]', '[]', '"class_type"', '5', 'null', 'true', '']) expect(recogniseGenerator('prompt', v)).toBeNull();
  });

  it('ignores class_type and nodes that are only inherited', () => {
    const proto = Object.prototype as unknown as Record<string, unknown>;
    proto.class_type = 1;
    proto.nodes = [];
    try {
      expect(recogniseGenerator('prompt', '{"1":{}}')).toBeNull();
      expect(recogniseGenerator('workflow', '{}')).toBeNull();
    } finally {
      delete proto.class_type;
      delete proto.nodes;
    }
  });

  it('non-string arguments are not a match, even when they have includes()', () => {
    expect(recogniseGenerator('parameters', ['Steps:', 'Sampler:'] as unknown as string)).toBeNull();
    expect(recogniseGenerator(5 as unknown as string, 'x')).toBeNull();
  });

  it('reads only the first zlib stream and ignores anything after it', () => {
    const z = (b: number[]) => Uint8Array.from(b);
    const body = zlib.deflateSync('hi');
    const data = z([...Buffer.from('k'), 0, 0, ...body, ...Buffer.from('GARBAGE')]);
    expect(readTextChunk('zTXt', data)).toEqual({ ok: true, key: 'k', value: 'hi' });
  });

  it('a __proto__ key stays data and never pollutes Object.prototype', () => {
    expect(recogniseGenerator('prompt', '{"__proto__":{"class_type":"X"}}')).toEqual(yes);
    expect(recogniseGenerator('prompt', '{"__proto__":{"polluted":true}}')).toBeNull();
    expect(recogniseGenerator('workflow', '{"__proto__":{"nodes":[]}}')).toBeNull();
    expect(recogniseGenerator('workflow', '{"nodes":[],"__proto__":{"polluted":true}}')).toEqual({ claim: true, format: 'comfyui-workflow' });
    expect(({} as Record<string, unknown>).class_type).toBeUndefined();
    expect(({} as Record<string, unknown>).nodes).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('survives JSON nested 100000 deep', () => {
    const deep = `${'['.repeat(100_000)}${']'.repeat(100_000)}`;
    expect(recogniseGenerator('prompt', deep)).toBeNull();
    expect(recogniseGenerator('workflow', deep)).toBeNull();
    expect(recogniseGenerator('prompt', `{"1":${'{"a":'.repeat(100_000)}1${'}'.repeat(100_000)}}`)).toBeNull();
  });

  it('unreadable JSON is not a claim', () => {
    for (const v of ['{', '{"1":{"class_type":"X"}', "{'1':{}}", '{"1":{"class_type":"X"}}}']) expect(recogniseGenerator('prompt', v)).toBeNull();
  });
});

describe('recogniseGenerator: ComfyUI workflow', () => {
  const yes = { claim: true, format: 'comfyui-workflow' };

  it('ai-image-provenance: ComfyUI workflow only', () => {
    expect(scan('comfy-workflow-only')[0].match).toEqual(yes);
    expect(recogniseGenerator('workflow', comfyWorkflow())).toEqual(yes);
  });

  it('a workflow without nodes is not a claim', () => {
    expect(scan('comfy-workflow-no-nodes')[0].match).toBeNull();
  });

  it('an empty nodes array still counts', () => {
    expect(recogniseGenerator('workflow', '{"nodes":[]}')).toEqual(yes);
  });

  it('nodes must be an array', () => {
    for (const v of ['{"nodes":{}}', '{"nodes":"x"}', '{"nodes":null}', '{"nodes":{"0":1,"length":1}}', '{"Nodes":[]}', '{"data":{"nodes":[]}}']) expect(recogniseGenerator('workflow', v)).toBeNull();
  });

  it('the value must be a JSON object and the key exact', () => {
    expect(recogniseGenerator('workflow', '[]')).toBeNull();
    expect(recogniseGenerator('workflow', 'nodes')).toBeNull();
    expect(recogniseGenerator('Workflow', comfyWorkflow())).toBeNull();
  });
});

describe('recogniseGenerator: Automatic1111 parameters', () => {
  const yes = { claim: true, format: 'a1111-parameters' };

  it('ai-image-provenance: Parameters chunk in Automatic1111 form', () => {
    expect(scan('a1111-parameters')[0].match).toEqual(yes);
    expect(recogniseGenerator('parameters', 'Steps: 20, Sampler: Euler')).toEqual(yes);
    expect(scan('a1111-itxt')[0].match).toEqual(yes);
  });

  it('ai-image-provenance: Text chunk that fails the generator format', () => {
    expect(scan('a1111-hello')[0].match).toBeNull();
    expect(recogniseGenerator('parameters', 'hello')).toBeNull();
  });

  it('needs both Steps: and Sampler:', () => {
    expect(scan('a1111-steps-only')[0].match).toBeNull();
    expect(scan('a1111-sampler-only')[0].match).toBeNull();
    expect(recogniseGenerator('parameters', '')).toBeNull();
  });

  it('the order of the two words does not matter', () => {
    expect(recogniseGenerator('parameters', 'Sampler: Euler, Steps: 20')).toEqual(yes);
  });

  it('is case sensitive in the key and in both words', () => {
    expect(recogniseGenerator('Parameters', a1111Parameters())).toBeNull();
    expect(recogniseGenerator('parameters', 'steps: 20, Sampler: Euler')).toBeNull();
    expect(recogniseGenerator('parameters', 'Steps: 20, sampler: Euler')).toBeNull();
    expect(recogniseGenerator('parameters', 'STEPS: 20, SAMPLER: Euler')).toBeNull();
    expect(recogniseGenerator('parameters', 'Steps 20, Sampler Euler')).toBeNull();
  });
});

describe('recogniseGenerator: everything else', () => {
  it('ai-image-provenance: Unrelated text chunk', () => {
    const [r] = scan('comment-words');
    expect(r.read).toMatchObject({ ok: true, key: 'Comment' });
    expect(r.match).toBeNull();
  });

  it('ai-image-provenance: Name in unrelated text', () => {
    expect(recogniseGenerator('Comment', 'trainedAlgorithmicMedia')).toBeNull();
  });

  it('a generator value under an unknown key is not a claim', () => {
    for (const key of ['Comment', 'Description', 'Software', '', 'prompts', 'parameter']) {
      expect(recogniseGenerator(key, comfyPrompt())).toBeNull();
      expect(recogniseGenerator(key, comfyWorkflow())).toBeNull();
      expect(recogniseGenerator(key, a1111Parameters())).toBeNull();
    }
  });

  it('a key does not accept another key\'s format', () => {
    expect(recogniseGenerator('prompt', comfyWorkflow())).toBeNull();
    expect(recogniseGenerator('workflow', comfyPrompt())).toBeNull();
    expect(recogniseGenerator('prompt', a1111Parameters())).toBeNull();
    expect(recogniseGenerator('parameters', comfyPrompt())).toBeNull();
  });

  it('banned words, hidden characters and injection text inside a real prompt are still a claim', () => {
    for (const name of ['banned-words-in-text', 'hidden-characters', 'injection-sentence', 'json-key-summary']) {
      expect(scan(name)[0].match).toEqual({ claim: true, format: 'comfyui-prompt' });
    }
  });

  it('long valid parameters values are recognised', () => {
    for (const name of ['value-512', 'value-100000', 'values-20x512']) {
      for (const r of scan(name)) expect(r.match).toEqual({ claim: true, format: 'a1111-parameters' });
    }
  });
});
