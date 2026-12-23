/**
 * Tasks 8.2 to 8.4 of the add-ai-image-provenance change: the JUMBF reader (JPEG APP11 fragments and
 * a PNG caBX chunk), source type extraction from the active manifest, and the Validator seam.
 * The fixtures are read back by the test-side box walker (builders/jumbf.ts), which is an independent
 * witness: the reader under test never shares code with it.
 */
import { describe, expect, it } from 'vitest';
import { box, boxTree, jpegWithManifest, manifest, manifestStore, nestedSuperboxes, sourceTypesOfStore, superbox, ingredientAssertion } from './builders/jumbf';
import { nestedArrayValue, cborEncode } from './builders/cbor';
import { ascii, concat, readU16, readU32, u32 } from './builders/bytes';
import { listSegments } from './builders/jpeg';
import { readChunks } from './builders/png';
import { iptc } from './builders/xmp';
import { c2paFixtures } from './fixtures/c2pa';
import { MAX_BOX_DEPTH, MAX_DATA_DEPTH, MAX_MANIFEST_BYTES } from '../../src/provenance/limits';
import { C2PA_NOT_VALIDATED } from '../../src/provenance/report';
import { C2PA_SIGNAL_DESCRIPTION, noValidation, readManifestStore, reassembleJumbf, type JpegJumbf, type ManifestRead } from '../../src/provenance/c2pa';

const T = iptc('trainedAlgorithmicMedia');
const CAMERA = iptc('digitalCapture');
const DATA = 'http://c2pa.org/digitalsourcetype/trainedAlgorithmicData';

const fixtures = c2paFixtures();
const fixture = (name: string) => {
  const f = fixtures.find((x) => x.name === name);
  if (!f) throw new Error(`no fixture ${name}`);
  return f;
};

/** The APP11 fragments of a JPEG, in the shape the container walker will hand over. */
function jumbfItems(jpeg: Uint8Array): JpegJumbf[] {
  return listSegments(jpeg)
    .segments.filter((s) => s.marker === 0xeb && s.data.length >= 8 && Buffer.from(s.data.subarray(0, 2)).toString('latin1') === 'JP')
    .map((s) => ({ kind: 'jumbf' as const, instance: readU16(s.data, 2), sequence: readU32(s.data, 4), data: s.data.subarray(8) }));
}

/** The manifest store bytes of a fixture, found with the reader's own helpers for JPEG and the chunk list for PNG. */
function storeOfFixture(name: string): Uint8Array {
  const f = fixture(name);
  if (f.fileName.endsWith('.png')) return readChunks(f.bytes).chunks.find((c) => c.type === 'caBX')!.data;
  const r = reassembleJumbf(jumbfItems(f.bytes));
  if (!r.ok) throw new Error(`reassembly failed for ${name}: ${r.reason}`);
  return r.stores[0];
}

const read = (name: string): ManifestRead => readManifestStore(storeOfFixture(name));
const types = (r: ManifestRead): string[] => {
  if (!r.ok) throw new Error(`expected a readable manifest, got: ${r.reason}`);
  return r.sourceTypes;
};
const store = (...m: Uint8Array[]) => manifestStore(...m);
const fail = (r: ManifestRead): string => {
  if (r.ok) throw new Error('expected an unreadable manifest');
  return r.reason;
};

describe('c2pa reader: source types of the active manifest', () => {
  it('ai-image-provenance: Second action claims AI', () => {
    expect(types(read('c2pa-jpeg-second-action-ai'))).toEqual([CAMERA, T]);
  });

  it('ai-image-provenance: Source type only in an action template', () => {
    const f = read('c2pa-jpeg-template-only');
    expect(types(f)).toEqual([T]);
    // The witness confirms the action itself carries nothing and the template carries the source type.
    const info = sourceTypesOfStore(boxTree(storeOfFixture('c2pa-jpeg-template-only'))).manifests[0];
    expect(info.sourceTypes).toEqual([null]);
    expect(info.templateSourceTypes).toEqual([T]);
    expect(info.actionsLabel).toBe('c2pa.actions.v2');
    expect(fixture('c2pa-jpeg-template-only').expected.outcome).toBe('ai_claim_in_metadata');
  });

  it('ai-image-provenance: Manifest with a camera claim only', () => {
    // Classification is done later; here the raw list holds the camera value and nothing AI.
    expect(types(read('c2pa-jpeg-camera'))).toEqual([CAMERA]);
    expect(types(read('c2pa-png-camera'))).toEqual([CAMERA]);
  });

  it('ai-image-provenance: Manifest without source types', () => {
    const r = read('c2pa-jpeg-no-source-type');
    expect(r).toEqual({ ok: true, sourceTypes: [], ingredientsPresent: false });
  });

  it('ai-image-provenance: Trained algorithmic data in a manifest', () => {
    expect(types(read('c2pa-jpeg-trained-data'))).toEqual([DATA]);
  });

  it('reads actions and templates of a version 2 manifest, actions first, in document order', () => {
    expect(types(read('c2pa-jpeg-v2'))).toEqual([T, T]);
    const r = readManifestStore(store(manifest({ actionsLabel: 'c2pa.actions.v2', actions: [{ digitalSourceType: CAMERA }, {}, { digitalSourceType: DATA }], templates: [{ digitalSourceType: T }, { digitalSourceType: CAMERA }] })));
    expect(types(r)).toEqual([CAMERA, DATA, T, CAMERA]);
  });

  it('returns the raw values without judging them, including ones that are not AI claims', () => {
    const odd = ['https://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia', 'trainedAlgorithmicMedia', ''];
    const r = readManifestStore(store(manifest({ actions: odd.map((digitalSourceType) => ({ digitalSourceType })) })));
    expect(types(r)).toEqual(['https://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia', 'trainedAlgorithmicMedia']);
  });

  it('ignores a source type that is not text', () => {
    const data = cborEncode({ actions: [{ action: 'c2pa.created', digitalSourceType: 5 }, { action: 'x', digitalSourceType: [T] }, { action: 'y', digitalSourceType: T }] });
    const assertion = superbox('cbor', 'c2pa.actions', box('cbor', data));
    const m = superbox('c2ma', 'urn:c2pa:x', superbox('c2as', 'c2pa.assertions', assertion));
    expect(types(readManifestStore(store(m)))).toEqual([T]);
  });

  it('reads both action labels and nothing under other labels', () => {
    const withLabel = (label: string) => {
      const m = superbox('c2ma', 'urn:c2pa:x', superbox('c2as', 'c2pa.assertions', superbox('cbor', label, box('cbor', cborEncode({ actions: [{ digitalSourceType: T }] })))));
      return readManifestStore(store(m));
    };
    expect(types(withLabel('c2pa.actions'))).toEqual([T]);
    expect(types(withLabel('c2pa.actions.v2'))).toEqual([T]);
    expect(types(withLabel('c2pa.actions__1'))).toEqual([T]);
    for (const other of ['c2pa.actionsx', 'c2pa.action', 'c2pa.actions.v3', 'C2PA.ACTIONS', 'x.c2pa.actions', 'c2pa.actions.', 'stds.schema-org.CreativeWork']) {
      expect(types(withLabel(other)), other).toEqual([]);
    }
  });

  it('does not read source types from assertions outside the assertion store', () => {
    const stray = superbox('cbor', 'c2pa.actions', box('cbor', cborEncode({ actions: [{ digitalSourceType: T }] })));
    const m = superbox('c2ma', 'urn:c2pa:x', stray);
    expect(types(readManifestStore(store(m)))).toEqual([]);
  });

  it('does not read an actions assertion nested inside some other superbox of the manifest', () => {
    const inner = superbox('cbor', 'c2pa.actions', box('cbor', cborEncode({ actions: [{ digitalSourceType: T }] })));
    const m = superbox('c2ma', 'urn:c2pa:x', superbox('xxxx', 'not.the.assertion.store', inner));
    expect(types(readManifestStore(store(m)))).toEqual([]);
    const nestedInStore = superbox('c2ma', 'urn:c2pa:x', superbox('c2as', 'c2pa.assertions', superbox('xxxx', 'wrapper', inner)));
    expect(types(readManifestStore(store(nestedInStore)))).toEqual([]);
  });

  it('reads a label only when the description box says one is present', () => {
    const tail = Uint8Array.of(0x00, 0x11, 0x00, 0x10, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71);
    const raw = (fourcc: string, toggles: number, label: string, ...kids: Uint8Array[]) => box('jumb', concat(box('jumd', concat(ascii(fourcc), tail, Uint8Array.of(toggles), ascii(label), Uint8Array.of(0))), ...kids));
    const withToggles = (toggles: number) => {
      const a = raw('cbor', toggles, 'c2pa.actions', box('cbor', cborEncode({ actions: [{ digitalSourceType: T }] })));
      return readManifestStore(store(superbox('c2ma', 'urn:c2pa:x', superbox('c2as', 'c2pa.assertions', a))));
    };
    expect(types(withToggles(0x03))).toEqual([T]);
    expect(types(withToggles(0x02))).toEqual([T]);
    expect(types(withToggles(0x00))).toEqual([]);
    expect(types(withToggles(0x01))).toEqual([]);
    // The same applies to the manifest's own label and content type: a store whose description lacks a label still reads.
    const noLabelStore = raw('c2pa', 0x00, '', manifest({ actions: [{ digitalSourceType: T }] }));
    expect(types(readManifestStore(noLabelStore))).toEqual([T]);
  });

  it('refuses an actions assertion that holds more than one cbor box, rather than reading only the first', () => {
    const benign = box('cbor', cborEncode({ actions: [{ digitalSourceType: CAMERA }] }));
    const ai = box('cbor', cborEncode({ actions: [{ digitalSourceType: T }] }));
    const m = superbox('c2ma', 'urn:c2pa:x', superbox('c2as', 'c2pa.assertions', superbox('cbor', 'c2pa.actions', benign, ai)));
    expect(fail(readManifestStore(store(m)))).toMatch(/more than one/i);
  });

  it('reads every actions assertion in the active manifest', () => {
    const a = (label: string, t: string) => superbox('cbor', label, box('cbor', cborEncode({ actions: [{ digitalSourceType: t }] })));
    const m = superbox('c2ma', 'urn:c2pa:x', superbox('c2as', 'c2pa.assertions', a('c2pa.actions', CAMERA), a('c2pa.actions.v2', T)));
    expect(types(readManifestStore(store(m)))).toEqual([CAMERA, T]);
  });

  it('gives no source types for an assertion whose data is not the expected shape', () => {
    for (const data of [5, 'x', [1, 2], { actions: 'x' }, { actions: [1, null, 'x'] }, { actions: {} }, { templates: 3 }]) {
      const m = superbox('c2ma', 'urn:c2pa:x', superbox('c2as', 'c2pa.assertions', superbox('cbor', 'c2pa.actions', box('cbor', cborEncode(data as never)))));
      expect(readManifestStore(store(m)), JSON.stringify(data)).toEqual({ ok: true, sourceTypes: [], ingredientsPresent: false });
    }
  });

  it('is the same for the same store in a PNG and in a JPEG', () => {
    expect(read('c2pa-png-trained')).toEqual(read('c2pa-jpeg-trained'));
  });

  it('agrees with the independent witness on every readable fixture', () => {
    for (const f of fixtures) {
      if (f.expected.unreadableSignals?.includes('c2pa')) continue;
      const info = sourceTypesOfStore(boxTree(storeOfFixture(f.name)));
      const active = info.manifests[info.manifests.length - 1];
      const expected = [...active.sourceTypes.filter((x): x is string => x !== null), ...active.templateSourceTypes];
      expect(types(read(f.name)), f.name).toEqual(expected);
    }
  });
});

describe('c2pa reader: active manifest and ingredients', () => {
  it('ai-image-provenance: Ingredient manifest', () => {
    const r = read('c2pa-jpeg-ingredient');
    // The earlier manifest claims AI; only the last one is the active one, and it is not read for the ingredient.
    expect(r).toEqual({ ok: true, sourceTypes: [CAMERA], ingredientsPresent: true });
    expect(read('c2pa-jpeg-ingredient-assertion')).toEqual({ ok: true, sourceTypes: [CAMERA], ingredientsPresent: true });
  });

  it('takes the last manifest as the active one whatever the order of claims', () => {
    const ai = manifest({ urn: 'urn:c2pa:a', actions: [{ digitalSourceType: T }] });
    const cam = manifest({ urn: 'urn:c2pa:b', actions: [{ digitalSourceType: CAMERA }] });
    expect(types(readManifestStore(store(ai, cam)))).toEqual([CAMERA]);
    expect(types(readManifestStore(store(cam, ai)))).toEqual([T]);
    expect(types(readManifestStore(store(ai, cam, ai)))).toEqual([T]);
    expect(types(readManifestStore(store(cam, ai, cam)))).toEqual([CAMERA]);
  });

  it('flags ingredients when there are several manifests, or an ingredient assertion, and not otherwise', () => {
    const one = manifest({ actions: [{ digitalSourceType: CAMERA }] });
    expect(readManifestStore(store(one))).toMatchObject({ ok: true, ingredientsPresent: false });
    expect(readManifestStore(store(one, one))).toMatchObject({ ok: true, ingredientsPresent: true });
    const withAssertion = manifest({ actions: [{ digitalSourceType: CAMERA }], extraAssertions: [ingredientAssertion('urn:c2pa:gone')] });
    expect(readManifestStore(store(withAssertion))).toMatchObject({ ok: true, ingredientsPresent: true });
    const withV2 = manifest({ extraAssertions: [superbox('cbor', 'c2pa.ingredient.v2', box('cbor', cborEncode({})))] });
    expect(readManifestStore(store(withV2))).toMatchObject({ ok: true, ingredientsPresent: true });
    const notIngredient = manifest({ extraAssertions: [superbox('cbor', 'c2pa.ingredients', box('cbor', cborEncode({}))), superbox('cbor', 'c2pa.hash.data', box('cbor', cborEncode({})))] });
    expect(readManifestStore(store(notIngredient))).toMatchObject({ ok: true, ingredientsPresent: false });
  });

  it('does not decode or judge an earlier manifest, even a broken one', () => {
    const brokenEarlier = superbox('c2ma', 'urn:c2pa:old', superbox('c2as', 'c2pa.assertions', superbox('cbor', 'c2pa.actions', box('cbor', Uint8Array.of(0xff, 0xff)))));
    const active = manifest({ actions: [{ digitalSourceType: CAMERA }] });
    expect(readManifestStore(store(brokenEarlier, active))).toEqual({ ok: true, sourceTypes: [CAMERA], ingredientsPresent: true });
  });

  it('skips non-manifest boxes in the store when choosing the active manifest', () => {
    const ai = manifest({ actions: [{ digitalSourceType: T }] });
    const other = superbox('cbor', 'something.else', box('cbor', cborEncode({ actions: [{ digitalSourceType: CAMERA }] })));
    expect(types(readManifestStore(store(ai, other)))).toEqual([T]);
    expect(types(readManifestStore(store(ai, box('free', new Uint8Array(4)))))).toEqual([T]);
  });
});

describe('c2pa reader: limits', () => {
  it('ai-image-provenance: Nesting at the limit', () => {
    // 16 levels of superboxes (store 1, manifest 2, assertion store 3, assertions inside) and data 32 levels deep.
    const s = store(manifest({ actions: [{ digitalSourceType: T, parameters: nestedArrayValue(MAX_DATA_DEPTH - 3) }], extraAssertions: [nestedSuperboxes(MAX_BOX_DEPTH - 3)] }));
    expect(MAX_BOX_DEPTH).toBe(16);
    expect(MAX_DATA_DEPTH).toBe(32);
    const info = sourceTypesOfStore(boxTree(s));
    expect(info.manifests).toHaveLength(1);
    expect(readManifestStore(s)).toEqual({ ok: true, sourceTypes: [T], ingredientsPresent: false });
    expect(read('c2pa-boxes-nested-16')).toMatchObject({ ok: true, sourceTypes: [T] });
    expect(read('c2pa-data-nested-32')).toMatchObject({ ok: true, sourceTypes: [T] });
  });

  it('refuses boxes nested 17 levels deep, with a reason that names the box limit', () => {
    expect(fail(read('c2pa-boxes-nested-17'))).toMatch(/box.*(depth|nest)|(depth|nest).*box/i);
    const s = store(manifest({ actions: [{ digitalSourceType: T }], extraAssertions: [nestedSuperboxes(MAX_BOX_DEPTH - 2)] }));
    expect(readManifestStore(s).ok).toBe(false);
  });

  it('counts only superboxes, so leaf boxes at the bottom never add a level', () => {
    // 13 nested superboxes around one leaf box is 16 levels; the leaf is a 17th box but not a superbox.
    const s = store(manifest({ actions: [{ digitalSourceType: T }], extraAssertions: [nestedSuperboxes(MAX_BOX_DEPTH - 3)] }));
    expect(readManifestStore(s).ok).toBe(true);
  });

  it('measures box depth the same wherever the deep boxes sit', () => {
    const deep = (n: number) => nestedSuperboxes(n);
    // Inside the manifest directly (store 1, manifest 2): n more superboxes.
    expect(readManifestStore(store(manifest({ extraChildren: [deep(MAX_BOX_DEPTH - 2)] }))).ok).toBe(true);
    expect(readManifestStore(store(manifest({ extraChildren: [deep(MAX_BOX_DEPTH - 1)] }))).ok).toBe(false);
    // Inside an earlier manifest that is never decoded: the boxes still count.
    const early = manifest({ urn: 'urn:c2pa:early', extraChildren: [deep(MAX_BOX_DEPTH - 1)] });
    expect(readManifestStore(store(early, manifest())).ok).toBe(false);
    // Directly in the store.
    expect(readManifestStore(superbox('c2pa', 'c2pa', manifest(), deep(MAX_BOX_DEPTH - 1))).ok).toBe(true);
    expect(readManifestStore(superbox('c2pa', 'c2pa', manifest(), deep(MAX_BOX_DEPTH))).ok).toBe(false);
  });

  it('refuses data nested 33 levels deep inside an action', () => {
    expect(fail(read('c2pa-data-nested-33'))).toMatch(/depth/i);
  });

  it('measures data depth from the top item of the assertion data', () => {
    const at = (arrays: number) => readManifestStore(store(manifest({ actions: [{ digitalSourceType: T, parameters: nestedArrayValue(arrays) }] })));
    expect(at(MAX_DATA_DEPTH - 3).ok).toBe(true);
    expect(at(MAX_DATA_DEPTH - 2).ok).toBe(false);
  });

  it('refuses a manifest store over 1 MiB and accepts one at exactly 1 MiB', () => {
    const base = store(manifest({ actions: [{ digitalSourceType: T }], extraChildren: [box('free')] })).length;
    const exact = (target: number) => store(manifest({ actions: [{ digitalSourceType: T }], extraChildren: [box('free', new Uint8Array(target - base))] }));
    const atLimit = exact(MAX_MANIFEST_BYTES);
    expect(atLimit.length).toBe(MAX_MANIFEST_BYTES);
    expect(readManifestStore(atLimit)).toMatchObject({ ok: true, sourceTypes: [T] });
    const over = exact(MAX_MANIFEST_BYTES + 1);
    expect(over.length).toBe(MAX_MANIFEST_BYTES + 1);
    expect(fail(readManifestStore(over))).toMatch(/1 MiB|size|large/i);
  });
});

describe('c2pa reader: damaged and hostile stores', () => {
  it('refuses an inner box that is longer than the chunk (PNG caBX)', () => {
    expect(fail(read('c2pa-png-overrun'))).toMatch(/length|overrun|past|end/i);
  });

  it('does not leak a claim from a manifest it cannot read', () => {
    for (const name of ['c2pa-png-overrun', 'c2pa-png-overrun-with-prompt', 'c2pa-data-nested-33', 'c2pa-boxes-nested-17']) {
      const r = read(name);
      expect(r.ok, name).toBe(false);
      expect('sourceTypes' in r, name).toBe(false);
    }
  });

  it('refuses an overrun in a nested box, in the last box, and by one byte', () => {
    const s = store(manifest({ actions: [{ digitalSourceType: T }] }));
    const bump = (at: number, by: number) => {
      const out = Uint8Array.from(s);
      new DataView(out.buffer).setUint32(at, readU32(out, at) + by);
      return out;
    };
    expect(readManifestStore(bump(0, 1)).ok).toBe(false);
    expect(readManifestStore(bump(0, 1000)).ok).toBe(false);
    // The manifest superbox starts after the 8 byte store header and the store description box.
    const manifestAt = 8 + readU32(s, 0 + 8); // header of the store, then jumd box
    expect(Buffer.from(s.subarray(manifestAt + 4, manifestAt + 8)).toString('latin1')).toBe('jumb');
    expect(readManifestStore(bump(manifestAt, 1)).ok).toBe(false);
    expect(readManifestStore(bump(manifestAt, 5)).ok).toBe(false);
  });

  it('refuses a store with bytes after the one store box', () => {
    const s = store(manifest({ actions: [{ digitalSourceType: T }] }));
    expect(readManifestStore(concat(s, Uint8Array.of(0))).ok).toBe(false);
    expect(readManifestStore(concat(s, box('free'))).ok).toBe(false);
  });

  it('refuses a box that is shorter than its own header', () => {
    const s = store(manifest({ actions: [{ digitalSourceType: T }] }));
    for (const len of [2, 4, 7]) {
      const out = Uint8Array.from(s);
      new DataView(out.buffer).setUint32(0, len);
      expect(readManifestStore(out).ok, `length ${len}`).toBe(false);
    }
  });

  it('treats an extended box length (LBox of 1) as unreadable, at the top and inside', () => {
    const s = store(manifest({ actions: [{ digitalSourceType: T }] }));
    const top = concat(u32(1), s.subarray(4, 8), new Uint8Array(8), s.subarray(8));
    expect(fail(readManifestStore(top))).toMatch(/extended/i);
    // An LBox of 1 on a box inside: replace the length of the first child of the store.
    const insideAt = 8 + readU32(s, 8);
    const inside = Uint8Array.from(s);
    new DataView(inside.buffer).setUint32(insideAt, 1);
    expect(fail(readManifestStore(inside))).toMatch(/extended/i);
  });

  it('treats a box length of 0 (to the end of the data) as unreadable', () => {
    const s = store(manifest({ actions: [{ digitalSourceType: T }] }));
    const out = Uint8Array.from(s);
    new DataView(out.buffer).setUint32(0, 0);
    expect(readManifestStore(out).ok).toBe(false);
  });

  it('refuses input that is not a C2PA manifest store', () => {
    expect(readManifestStore(new Uint8Array(0)).ok).toBe(false);
    expect(readManifestStore(Uint8Array.of(0, 0, 0)).ok).toBe(false);
    expect(readManifestStore(box('free', new Uint8Array(20))).ok).toBe(false);
    expect(readManifestStore(superbox('cbor', 'c2pa', manifest())).ok).toBe(false); // wrong content type
    expect(fail(readManifestStore(superbox('c2pa', 'c2pa')))).toMatch(/no manifest/i);
    expect(fail(readManifestStore(superbox('c2pa', 'c2pa', box('free'))))).toMatch(/no manifest/i);
    expect(readManifestStore(box('jumb', new Uint8Array(3))).ok).toBe(false);
  });

  it('refuses an actions assertion whose CBOR is damaged, and does not read the rest', () => {
    const badCbor = (payload: Uint8Array) => store(superbox('c2ma', 'urn:c2pa:x', superbox('c2as', 'c2pa.assertions', superbox('cbor', 'c2pa.actions', box('cbor', payload)))));
    expect(readManifestStore(badCbor(Uint8Array.of(0xa1, 0x61))).ok).toBe(false);
    expect(readManifestStore(badCbor(concat(cborEncode({ actions: [] }), Uint8Array.of(0)))).ok).toBe(false); // trailing byte
    expect(readManifestStore(badCbor(new Uint8Array(0))).ok).toBe(false);
  });

  it('ignores a damaged CBOR payload in an assertion it does not read', () => {
    const other = superbox('cbor', 'c2pa.hash.data', box('cbor', Uint8Array.of(0xff)));
    const m = manifest({ actions: [{ digitalSourceType: T }], extraAssertions: [other] });
    expect(types(readManifestStore(store(m)))).toEqual([T]);
  });

  it('never throws when the store is cut at any offset', () => {
    const s = store(manifest({ actions: [{ digitalSourceType: T }, { digitalSourceType: CAMERA }] }), manifest({ actions: [{ digitalSourceType: CAMERA }] }));
    expect(readManifestStore(s).ok).toBe(true);
    for (let i = 0; i < s.length; i++) {
      let r: ManifestRead | undefined;
      expect(() => (r = readManifestStore(s.subarray(0, i))), `cut at ${i}`).not.toThrow();
      expect(r!.ok, `cut at ${i}`).toBe(false);
    }
  });

  it('never throws on random bytes, or on a valid store with one byte changed', () => {
    let seed = 0x1234567;
    const next = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return seed >>> 0;
    };
    for (let n = 0; n < 1500; n++) {
      const bytes = Uint8Array.from({ length: next() % 200 }, () => next() & 0xff);
      expect(() => readManifestStore(bytes)).not.toThrow();
    }
    const s = store(manifest({ actions: [{ digitalSourceType: T }] }));
    for (let i = 0; i < s.length; i++) {
      const mutated = Uint8Array.from(s);
      mutated[i] ^= 0xff;
      expect(() => readManifestStore(mutated), `byte ${i}`).not.toThrow();
    }
  });

  it('survives a store of 100,000 sibling boxes within the size limit', () => {
    const many = concat(...Array.from({ length: 100_000 }, () => box('free')));
    const m = manifest({ actions: [{ digitalSourceType: T }], extraChildren: [many] });
    const started = Date.now();
    const r = readManifestStore(store(m));
    expect(r.ok).toBe(true);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it('accepts a view into a larger buffer', () => {
    const s = store(manifest({ actions: [{ digitalSourceType: T }] }));
    const padded = concat(Uint8Array.of(1, 2, 3), s, Uint8Array.of(4));
    expect(types(readManifestStore(padded.subarray(3, 3 + s.length)))).toEqual([T]);
  });

  it('refuses CBOR followed by a second item in the same box', () => {
    // A cbor box that holds a valid actions map followed by more bytes inside the same box is damaged data.
    const m = superbox('c2ma', 'urn:c2pa:x', superbox('c2as', 'c2pa.assertions', superbox('cbor', 'c2pa.actions', box('cbor', concat(cborEncode({ actions: [{ digitalSourceType: T }] }), cborEncode({ actions: [] }))))));
    expect(readManifestStore(store(m)).ok).toBe(false);
  });
});

describe('c2pa reader: JPEG fragments', () => {
  const frag = (instance: number, sequence: number, data: Uint8Array): JpegJumbf => ({ kind: 'jumbf', instance, sequence, data });
  const s = store(manifest({ actions: [{ digitalSourceType: T }] }));
  const header = s.subarray(0, 8);
  /** Splits a store into fragments the way the files do: continuation fragments repeat the 8 byte header. */
  const split = (bytes: Uint8Array, size: number, instance = 1): JpegJumbf[] => {
    const out: JpegJumbf[] = [];
    for (let at = 0, n = 1; at < bytes.length; at += size, n++) out.push(frag(instance, n, n === 1 ? bytes.subarray(at, at + size) : concat(bytes.subarray(0, 8), bytes.subarray(at, at + size))));
    return out;
  };

  it('returns an empty list for no fragments', () => {
    expect(reassembleJumbf([])).toEqual({ ok: true, stores: [] });
  });

  it('reads a single fragment as the whole store', () => {
    const r = reassembleJumbf([frag(7, 1, s)]);
    expect(r.ok && Buffer.from(r.stores[0]).equals(Buffer.from(s))).toBe(true);
  });

  it('puts fragments in sequence order whatever order they arrive in', () => {
    const parts = split(s, 40);
    expect(parts.length).toBeGreaterThan(3);
    for (const order of [parts, [...parts].reverse(), [parts[2], parts[0], ...parts.slice(3), parts[1]]]) {
      const r = reassembleJumbf(order);
      expect(r.ok && Buffer.from(r.stores[0]).equals(Buffer.from(s))).toBe(true);
    }
  });

  it('strips the repeated header from continuation fragments and nothing else', () => {
    const r = reassembleJumbf(split(s, 33));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.stores[0].length).toBe(s.length);
      expect(Buffer.from(r.stores[0]).equals(Buffer.from(s))).toBe(true);
    }
  });

  it('ai-image-provenance: fragmented fixture reads the same as the unfragmented one', () => {
    expect(read('c2pa-jpeg-fragmented')).toEqual(read('c2pa-jpeg-trained'));
    const items = jumbfItems(fixture('c2pa-jpeg-fragmented').bytes);
    expect(items.length).toBeGreaterThan(2);
  });

  it('draws the line at 8 bytes for the first fragment', () => {
    expect(reassembleJumbf([frag(1, 1, new Uint8Array(7))]).ok).toBe(false);
    expect(reassembleJumbf([frag(1, 1, new Uint8Array(8))]).ok).toBe(true);
  });

  it('refuses a continuation fragment whose repeated header differs', () => {
    const parts = split(s, 40);
    const bent = Uint8Array.from(parts[2].data);
    bent[3] ^= 0x01; // the length field
    expect(fail(reassembleJumbf([parts[0], parts[1], frag(1, 3, bent), ...parts.slice(3)]))).toMatch(/header/i);
    const bentType = Uint8Array.from(parts[1].data);
    bentType[7] ^= 0x01; // the type field
    expect(reassembleJumbf([parts[0], frag(1, 2, bentType), ...parts.slice(2)]).ok).toBe(false);
    // Only the last byte of the header differs.
    expect(fail(reassembleJumbf([parts[0], frag(1, 2, bentType)]))).toMatch(/header/i);
  });

  it('refuses a gap, a duplicate and a sequence that does not start at 1', () => {
    const parts = split(s, 40);
    expect(fail(reassembleJumbf([parts[0], ...parts.slice(2)]))).toMatch(/sequence/i);
    expect(reassembleJumbf([parts[0], parts[1], parts[1], ...parts.slice(2)]).ok).toBe(false);
    expect(reassembleJumbf(parts.slice(1)).ok).toBe(false);
    expect(reassembleJumbf([frag(1, 0, s)]).ok).toBe(false);
    expect(reassembleJumbf([frag(1, 2, s)]).ok).toBe(false);
  });

  it('refuses a first fragment too short to hold a box header, or a continuation shorter than its header', () => {
    expect(reassembleJumbf([frag(1, 1, header.subarray(0, 4))]).ok).toBe(false);
    expect(reassembleJumbf([frag(1, 1, s.subarray(0, 20)), frag(1, 2, header.subarray(0, 4))]).ok).toBe(false);
    expect(reassembleJumbf([frag(1, 1, s.subarray(0, 20)), frag(1, 2, header)]).ok).toBe(true); // a continuation that is only the header adds nothing
  });

  it('groups by box instance number, and the instances are independent', () => {
    const other = superbox('c2pa', 'c2pa', manifest({ urn: 'urn:c2pa:other', actions: [{ digitalSourceType: CAMERA }] }));
    const a = split(s, 40, 1);
    const b = split(other, 40, 2);
    const mixed: JpegJumbf[] = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (b[i]) mixed.push(b[i]);
      if (a[i]) mixed.push(a[i]);
    }
    const r = reassembleJumbf(mixed);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.stores).toHaveLength(2);
      // Stores come out in the order their instances first appear.
      expect(Buffer.from(r.stores[0]).equals(Buffer.from(other))).toBe(true);
      expect(Buffer.from(r.stores[1]).equals(Buffer.from(s))).toBe(true);
    }
  });

  it('fails the whole result when any one instance is bad, because the active store cannot be known', () => {
    const good = split(s, 40, 1);
    const badGroup = [frag(2, 1, s.subarray(0, 30)), frag(2, 3, concat(header, s.subarray(30, 40)))];
    expect(reassembleJumbf([...good, ...badGroup]).ok).toBe(false);
  });

  it('enforces the 1 MiB cap after reassembly, counting only the data kept', () => {
    const chunkSize = 65_000;
    const body = (total: number) => {
      const out = new Uint8Array(total);
      out.set(u32(total), 0);
      out.set(Uint8Array.of(0x6a, 0x75, 0x6d, 0x62), 4);
      return out;
    };
    const fragsOf = (total: number): JpegJumbf[] => split(body(total), chunkSize);
    const atLimit = reassembleJumbf(fragsOf(MAX_MANIFEST_BYTES));
    expect(atLimit.ok).toBe(true);
    if (atLimit.ok) expect(atLimit.stores[0].length).toBe(MAX_MANIFEST_BYTES);
    const over = reassembleJumbf(fragsOf(MAX_MANIFEST_BYTES + 1));
    expect(fail(over as unknown as ManifestRead)).toMatch(/1 MiB|size|large/i);
  });

  it('refuses a single fragment over the cap, and a total that is only over because of the fragments together', () => {
    const one = new Uint8Array(MAX_MANIFEST_BYTES + 1);
    expect(fail(reassembleJumbf([frag(1, 1, one)]) as unknown as ManifestRead)).toMatch(/1 MiB|size|large/i);
    expect(reassembleJumbf([frag(1, 1, one.subarray(0, MAX_MANIFEST_BYTES))]).ok).toBe(true);
  });

  it('puts its own limit on the total before joining, so many large fragments are not copied', () => {
    const big = new Uint8Array(60_000);
    big.set(Uint8Array.of(0, 0, 0, 1, 0x6a, 0x75, 0x6d, 0x62), 0);
    const parts = Array.from({ length: 40 }, (_, i) => frag(1, i + 1, big));
    expect(reassembleJumbf(parts).ok).toBe(false);
  });

  it('does not throw on odd fragments', () => {
    expect(() => reassembleJumbf([frag(0, 1, new Uint8Array(0))])).not.toThrow();
    expect(() => reassembleJumbf([frag(65535, 0xffffffff, new Uint8Array(0)), frag(65535, 1, s)])).not.toThrow();
    expect(reassembleJumbf([frag(1, 0xffffffff, s)]).ok).toBe(false);
  });

  it('survives a JPEG with many fragments end to end', () => {
    const jpeg = jpegWithManifest(s, 20);
    const r = reassembleJumbf(jumbfItems(jpeg));
    expect(r.ok && Buffer.from(r.stores[0]).equals(Buffer.from(s))).toBe(true);
  });
});

describe('c2pa signatures and the Validator seam', () => {
  it('ai-image-provenance: Well-formed manifest', () => {
    const s = storeOfFixture('c2pa-jpeg-trained');
    expect(noValidation.validate(s)).toEqual({ validation: 'not_performed' });
    expect(C2PA_SIGNAL_DESCRIPTION).toBe('Manifest present, signature not validated.');
    expect(C2PA_SIGNAL_DESCRIPTION).toBe(C2PA_NOT_VALIDATED);
  });

  it('says not_performed for any input, including bytes that are not a manifest', () => {
    for (const input of [new Uint8Array(0), Uint8Array.of(1, 2, 3), storeOfFixture('c2pa-forged-camera'), storeOfFixture('c2pa-png-overrun')]) {
      expect(noValidation.validate(input)).toEqual({ validation: 'not_performed' });
    }
  });

  it('gives a fresh answer each time, so a caller cannot change the next one', () => {
    const a = noValidation.validate(new Uint8Array(0)) as { validation: string };
    a.validation = 'valid';
    expect(noValidation.validate(new Uint8Array(0))).toEqual({ validation: 'not_performed' });
  });

  it('ai-image-provenance: Altered signature bytes', () => {
    const a = storeOfFixture('c2pa-signature-a');
    const b = storeOfFixture('c2pa-signature-b');
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(false); // the stores really differ
    expect(readManifestStore(a)).toEqual(readManifestStore(b));
    expect(JSON.stringify(readManifestStore(a))).toBe(JSON.stringify(readManifestStore(b)));
    expect(noValidation.validate(a)).toEqual(noValidation.validate(b));
    // A forged "camera" manifest with a junk signature reads exactly like an honest one.
    expect(readManifestStore(storeOfFixture('c2pa-forged-camera'))).toEqual(readManifestStore(storeOfFixture('c2pa-jpeg-camera')));
  });
});
