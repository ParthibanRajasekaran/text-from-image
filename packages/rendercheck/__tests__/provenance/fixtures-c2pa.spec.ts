/**
 * Task 2.6 of the add-ai-image-provenance change: CBOR and JUMBF builders, and manifest fixtures.
 * The CBOR encoder is checked against the examples in RFC 8949 appendix A, not only against its own
 * decoder. Manifests are decoded back through an independent box walker, and fragmented JPEG
 * manifests are reassembled and compared with the original bytes.
 */
import { describe, expect, it } from 'vitest';
import * as jpegjs from 'jpeg-js';
import { PNG } from 'pngjs';
import { CborTag, cborDecode, cborEncode, nestedArrays } from './builders/cbor';
import { box, jpegWithManifest, manifest, manifestStore, superbox } from './builders/jumbf';
import { boxTree, maxBoxDepth, reassembleApp11, sourceTypesOfStore } from './builders/jumbf';
import { listSegments } from './builders/jpeg';
import { readChunks } from './builders/png';
import { iptc } from './builders/xmp';
import { MAX_BOX_DEPTH, MAX_DATA_DEPTH } from '../../src/provenance/limits';
import { c2paFixtures } from './fixtures/c2pa';

const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');
const cborBigBox = (n: number) => box('cbor', cborEncode(new Uint8Array(n)));

describe('cbor builder: RFC 8949 appendix A examples', () => {
  it.each([
    [0, '00'],
    [23, '17'],
    [24, '1818'],
    [1000, '1903e8'],
    [1_000_000, '1a000f4240'],
    [-1, '20'],
    [-1000, '3903e7'],
    ['', '60'],
    ['a', '6161'],
    ['IETF', '6449455446'],
    [[], '80'],
    [[1, 2, 3], '83010203'],
    [[1, [2, 3], [4, 5]], '8301820203820405'],
    [null, 'f6'],
    [true, 'f5'],
    [false, 'f4'],
    [Uint8Array.of(1, 2, 3, 4), '4401020304'],
    [new CborTag(1, 1363896240), 'c11a514b67b0'],
  ])('encodes %j as %s', (value, expected) => {
    expect(hex(cborEncode(value as never))).toBe(expected);
  });

  it('encodes a map in insertion order', () => {
    expect(hex(cborEncode({ a: 1, b: [2, 3] }))).toBe('a26161016162820203');
  });

  it('decodes what it encodes', () => {
    const value = { actions: [{ action: 'c2pa.created', digitalSourceType: iptc('trainedAlgorithmicMedia') }], n: -5, ok: true, nothing: null };
    expect(cborDecode(cborEncode(value))).toEqual(value);
  });

  it('builds nested arrays of a chosen depth', () => {
    const depthOf = (v: unknown): number => (Array.isArray(v) ? 1 + Math.max(0, ...v.map(depthOf)) : 0);
    expect(depthOf(cborDecode(nestedArrays(5)))).toBe(5);
    expect(depthOf(cborDecode(nestedArrays(MAX_DATA_DEPTH + 1)))).toBe(MAX_DATA_DEPTH + 1);
  });
});

const all = c2paFixtures();
const byName = (name: string) => {
  const f = all.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return f;
};
/** The manifest store bytes inside a fixture, however it is embedded. */
function storeOf(name: string): Uint8Array {
  const f = byName(name);
  if (f.fileName.endsWith('.png')) {
    const c = readChunks(f.bytes).chunks.find((x) => x.type === 'caBX');
    if (!c) throw new Error('no caBX chunk');
    return c.data;
  }
  return reassembleApp11(f.bytes);
}

describe('c2pa fixtures: the set', () => {
  it('has every fixture task 2.6 asks for', () => {
    expect(all.map((f) => f.name).sort()).toEqual(
      [
        'c2pa-boxes-nested-16',
        'c2pa-boxes-nested-17',
        'c2pa-data-nested-32',
        'c2pa-data-nested-33',
        'c2pa-jpeg-ingredient-assertion',
        'c2pa-png-camera-with-workflow',
        'c2pa-forged-camera',
        'c2pa-jpeg-camera',
        'c2pa-jpeg-fragmented',
        'c2pa-jpeg-ingredient',
        'c2pa-jpeg-no-source-type',
        'c2pa-jpeg-second-action-ai',
        'c2pa-jpeg-template-only',
        'c2pa-jpeg-trained',
        'c2pa-jpeg-trained-data',
        'c2pa-jpeg-v2',
        'c2pa-png-camera',
        'c2pa-png-overrun',
        'c2pa-png-overrun-with-prompt',
        'c2pa-png-trained',
        'c2pa-signature-a',
        'c2pa-signature-b',
      ].sort(),
    );
  });

  it('is the same every time', () => {
    const again = c2paFixtures();
    for (const f of all) expect(Buffer.from(again.find((x) => x.name === f.name)!.bytes).equals(Buffer.from(f.bytes)), f.name).toBe(true);
  });

  it('keeps every JPEG decodable and every PNG well formed', () => {
    for (const f of all) {
      if (f.fileName.endsWith('.jpg')) expect(jpegjs.decode(f.bytes, { useTArray: true }).width, f.name).toBe(8);
      else {
        expect(readChunks(f.bytes).error, f.name).toBeUndefined();
        expect(PNG.sync.read(Buffer.from(f.bytes)).width, f.name).toBe(1);
      }
    }
  });
});

describe('c2pa fixtures: the manifest inside each', () => {
  const T = iptc('trainedAlgorithmicMedia');
  const camera = iptc('digitalCapture');
  const cases: Array<[string, string, Array<string | null>]> = [
    // name, actions label, source type of each action in the active manifest
    ['c2pa-jpeg-trained', 'c2pa.actions', [T]],
    ['c2pa-jpeg-camera', 'c2pa.actions', [camera]],
    ['c2pa-forged-camera', 'c2pa.actions', [camera]],
    ['c2pa-jpeg-no-source-type', 'c2pa.actions', [null]],
    ['c2pa-jpeg-second-action-ai', 'c2pa.actions', [camera, T]],
    ['c2pa-jpeg-trained-data', 'c2pa.actions', ['http://c2pa.org/digitalsourcetype/trainedAlgorithmicData']],
    ['c2pa-jpeg-v2', 'c2pa.actions.v2', [T]],
    ['c2pa-jpeg-fragmented', 'c2pa.actions', [T]],
    ['c2pa-png-trained', 'c2pa.actions', [T]],
    ['c2pa-png-camera', 'c2pa.actions', [camera]],
    ['c2pa-signature-a', 'c2pa.actions', [T]],
    ['c2pa-signature-b', 'c2pa.actions', [T]],
  ];

  it.each(cases)('%s holds a %s assertion with the right source types', (name, label, types) => {
    const store = boxTree(storeOf(name));
    const info = sourceTypesOfStore(store);
    expect(info.manifests.length).toBeGreaterThanOrEqual(1);
    const active = info.manifests[info.manifests.length - 1];
    expect(active.actionsLabel).toBe(label);
    expect(active.sourceTypes).toEqual(types);
  });

  it('ingredient has two manifests in one store, the ingredient first and the active one last', () => {
    const info = sourceTypesOfStore(boxTree(storeOf('c2pa-jpeg-ingredient')));
    expect(info.manifests).toHaveLength(2);
    expect(info.manifests[0].sourceTypes).toEqual([T]);
    expect(info.manifests[1].sourceTypes).toEqual([camera]);
    expect(byName('c2pa-jpeg-ingredient').expected).toMatchObject({ outcome: 'metadata_without_ai_claim', warnings: ['ingredients_not_scanned'] });
  });

  it('v2 also carries the source type in an action template', () => {
    const info = sourceTypesOfStore(boxTree(storeOf('c2pa-jpeg-v2')));
    expect(info.manifests[0].templateSourceTypes).toEqual([T]);
  });
});

describe('c2pa fixtures: fragmented JPEG manifests', () => {
  it('splits the fragmented fixture into several APP11 segments with the JUMBF header fields', () => {
    const app11 = (name: string) => {
      const out: Uint8Array[] = [];
      let at = 2;
      const b = byName(name).bytes;
      while (at + 4 <= b.length && b[at] === 0xff) {
        const len = (b[at + 2] << 8) | b[at + 3];
        if (b[at + 1] === 0xeb) out.push(b.subarray(at + 4, at + 2 + len));
        if (b[at + 1] === 0xda) break;
        at += 2 + len;
      }
      return out;
    };
    const single = app11('c2pa-jpeg-trained');
    const many = app11('c2pa-jpeg-fragmented');
    expect(single).toHaveLength(1);
    expect(many.length).toBeGreaterThan(2);
    many.forEach((p, i) => {
      expect(Buffer.from(p.subarray(0, 2)).toString('latin1')).toBe('JP');
      expect(((p[2] << 8) | p[3])).toBe(((many[0][2] << 8) | many[0][3])); // the same box instance number
      expect(((p[4] << 24) | (p[5] << 16) | (p[6] << 8) | p[7]) >>> 0).toBe(i + 1); // sequence 1..N
      if (i > 0) expect(hex(p.subarray(8, 16))).toBe(hex(many[0].subarray(8, 16))); // repeated LBox and TBox
    });
  });

  it('reassembles to the same bytes as the unfragmented manifest', () => {
    expect(hex(storeOf('c2pa-jpeg-fragmented'))).toBe(hex(storeOf('c2pa-jpeg-trained')));
  });
});

describe('c2pa fixtures: broken and hostile manifests', () => {
  it('png-overrun has a complete caBX chunk whose inner box claims to be longer than the chunk', () => {
    const f = readChunks(byName('c2pa-png-overrun').bytes);
    expect(f.error).toBeUndefined();
    const c = f.chunks.find((x) => x.type === 'caBX')!;
    expect(c.crcOk).toBe(true);
    const declared = ((c.data[0] << 24) | (c.data[1] << 16) | (c.data[2] << 8) | c.data[3]) >>> 0;
    expect(declared).toBeGreaterThan(c.data.length);
    expect(byName('c2pa-png-overrun').expected).toMatchObject({ outcome: 'no_provenance_found', unreadableSignals: ['c2pa'] });
  });

  it('png-overrun-with-prompt has the same broken manifest beside an intact ComfyUI prompt', () => {
    const types = readChunks(byName('c2pa-png-overrun-with-prompt').bytes).chunks.map((c) => c.type);
    expect(types).toContain('caBX');
    expect(types).toContain('tEXt');
    expect(byName('c2pa-png-overrun-with-prompt').expected).toMatchObject({ outcome: 'ai_claim_in_metadata', unreadableSignals: ['c2pa'] });
  });

  /** Depth of decoded data, counting the top-level item as level 1, as the design counts it. */
  const dataDepth = (v: unknown): number =>
    v instanceof Uint8Array ? 0 : Array.isArray(v) ? 1 + Math.max(0, ...v.map(dataDepth)) : v && typeof v === 'object' ? 1 + Math.max(0, ...Object.values(v).map(dataDepth)) : 0;
  const activeManifest = (name: string) => {
    const info = sourceTypesOfStore(boxTree(storeOf(name)));
    return info.manifests[info.manifests.length - 1];
  };

  it('data-nested-33 puts 33 nested arrays inside an action, so any reader that decodes actions meets them', () => {
    const m = activeManifest('c2pa-data-nested-33');
    const action = (m.actionsData as { actions: Array<{ parameters?: unknown }> }).actions[0];
    expect(dataDepth(action.parameters)).toBe(MAX_DATA_DEPTH + 1);
    expect(dataDepth(m.actionsData)).toBeGreaterThan(MAX_DATA_DEPTH);
    expect(byName('c2pa-data-nested-33').expected).toMatchObject({ outcome: 'no_provenance_found', unreadableSignals: ['c2pa'] });
  });

  it('data-nested-32 is exactly at the data limit, counting the assertion data from its top-level item', () => {
    const m = activeManifest('c2pa-data-nested-32');
    expect(dataDepth(m.actionsData)).toBe(MAX_DATA_DEPTH);
    expect(byName('c2pa-data-nested-32').expected.outcome).toBe('ai_claim_in_metadata');
  });

  it('boxes-nested-17 nests boxes inside the assertion store, 17 levels deep counting the store as 1', () => {
    const roots = boxTree(storeOf('c2pa-boxes-nested-17'));
    expect(maxBoxDepth(roots)).toBe(MAX_BOX_DEPTH + 1);
    const manifestNode = roots[0].children.find((c) => c.fourcc === 'c2ma')!;
    const assertions = manifestNode.children.find((c) => c.fourcc === 'c2as')!;
    expect(3 + maxBoxDepth(assertions.children)).toBe(MAX_BOX_DEPTH + 1);
    expect(maxBoxDepth(boxTree(storeOf('c2pa-jpeg-trained')))).toBeLessThanOrEqual(MAX_BOX_DEPTH);
    expect(byName('c2pa-boxes-nested-17').expected).toMatchObject({ outcome: 'no_provenance_found', unreadableSignals: ['c2pa'] });
  });

  it('boxes-nested-16 is exactly at the box limit and is read normally', () => {
    expect(maxBoxDepth(boxTree(storeOf('c2pa-boxes-nested-16')))).toBe(MAX_BOX_DEPTH);
    expect(byName('c2pa-boxes-nested-16').expected.outcome).toBe('ai_claim_in_metadata');
  });

  it('signature-a and signature-b differ only in the signature bytes', () => {
    const a = storeOf('c2pa-signature-a');
    const b = storeOf('c2pa-signature-b');
    expect(a.length).toBe(b.length);
    const diff = [...a].map((v, i) => (v === b[i] ? -1 : i)).filter((i) => i >= 0);
    expect(diff.length).toBeGreaterThan(0);
    const sig = (store: Uint8Array) => {
      const info = sourceTypesOfStore(boxTree(store));
      return info.manifests[0].signatureBytes!;
    };
    // Every differing byte lies inside the signature value.
    const sa = sig(a), sb = sig(b);
    expect(hex(sa)).not.toBe(hex(sb));
    expect(diff.length).toBe(sa.length);
    expect(byName('c2pa-signature-a').expected).toEqual(byName('c2pa-signature-b').expected);
  });

  it('forged-camera is a well-formed camera manifest that carries no valid signature', () => {
    const info = sourceTypesOfStore(boxTree(storeOf('c2pa-forged-camera')));
    expect(info.manifests[0].sourceTypes).toEqual([iptc('digitalCapture')]);
    expect(byName('c2pa-forged-camera').expected.outcome).toBe('metadata_without_ai_claim');
  });
});

describe('c2pa fixtures: ingredients and conflicts', () => {
  it('ingredient-assertion has a real c2pa.ingredient assertion in the active manifest pointing at the first manifest', () => {
    const roots = boxTree(storeOf('c2pa-jpeg-ingredient-assertion'));
    const manifests = roots[0].children.filter((c) => c.fourcc === 'c2ma');
    expect(manifests).toHaveLength(2);
    const active = manifests[1];
    const labels = active.children.find((c) => c.fourcc === 'c2as')!.children.filter((c) => c.type === 'jumb').map((c) => c.label);
    expect(labels).toContain('c2pa.ingredient.v3');
    expect(byName('c2pa-jpeg-ingredient-assertion').expected).toMatchObject({ outcome: 'metadata_without_ai_claim', warnings: ['ingredients_not_scanned'] });
  });

  it('camera-with-workflow has a camera manifest and a ComfyUI workflow chunk in one PNG', () => {
    const types = readChunks(byName('c2pa-png-camera-with-workflow').bytes).chunks.map((c) => c.type);
    expect(types).toContain('caBX');
    expect(types).toContain('tEXt');
    const info = sourceTypesOfStore(boxTree(storeOf('c2pa-png-camera-with-workflow')));
    expect(info.manifests[0].sourceTypes).toEqual([iptc('digitalCapture')]);
    expect(byName('c2pa-png-camera-with-workflow').expected).toMatchObject({ outcome: 'ai_claim_in_metadata', signalCount: 2 });
  });
});

describe('c2pa builders: a store larger than one segment', () => {
  it('splits a store over 65 KB with the default fragment size, within the segment size limit, and reassembles it', () => {
    const big = manifestStore(manifest({ actions: [{ digitalSourceType: iptc('trainedAlgorithmicMedia') }], extraAssertions: [superbox('cbor', 'org.example.big', new Uint8Array(0))] }));
    const padded = manifestStore(manifest({ actions: [{ digitalSourceType: iptc('trainedAlgorithmicMedia') }], extraAssertions: [superbox('cbor', 'org.example.big', cborBigBox(200_000))] }));
    expect(padded.length).toBeGreaterThan(65_533 * 2);
    const jpeg = jpegWithManifest(padded);
    const app11 = listSegments(jpeg).segments.filter((s) => s.marker === 0xeb);
    expect(app11.length).toBeGreaterThan(2);
    for (const s of app11) expect(s.data.length).toBeLessThanOrEqual(65_533);
    expect(hex(reassembleApp11(jpeg))).toBe(hex(padded));
    expect(big.length).toBeLessThan(padded.length);
  });
});

describe('c2pa fixtures: what each must report', () => {
  const claim = { type: 'c2pa', strength: 'c2pa_not_validated', kind: 'generated' };
  it.each(['c2pa-jpeg-trained', 'c2pa-jpeg-second-action-ai', 'c2pa-jpeg-trained-data', 'c2pa-jpeg-v2', 'c2pa-jpeg-fragmented', 'c2pa-png-trained', 'c2pa-signature-a', 'c2pa-signature-b', 'c2pa-boxes-nested-16', 'c2pa-data-nested-32'])('%s is an AI claim in a manifest', (name) => {
    expect(byName(name).expected).toMatchObject({ outcome: 'ai_claim_in_metadata', claims: [claim] });
  });

  it.each(['c2pa-jpeg-camera', 'c2pa-jpeg-no-source-type', 'c2pa-png-camera', 'c2pa-forged-camera'])('%s is metadata without an AI claim', (name) => {
    expect(byName(name).expected.outcome).toBe('metadata_without_ai_claim');
  });
});
