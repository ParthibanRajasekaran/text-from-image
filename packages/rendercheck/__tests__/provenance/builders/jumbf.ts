/**
 * Builds C2PA manifest stores as JUMBF boxes and embeds them in JPEG (APP11 fragments) and PNG
 * (a caBX chunk), using the layout confirmed on real files in task 1.1. Nothing is signed: the
 * reader never validates, so a signature is just bytes. A separate box walker reads them back.
 */
import { ascii, concat, equal, readU16, readU32, u16, u32 } from './bytes';
import { CborTag, cborDecode, cborEncode, type CborValue } from './cbor';
import { baseJpeg, insertAfterApp0, listSegments, segment } from './jpeg';
import { chunk, simplePng } from './png';

export const box = (type: string, payload: Uint8Array = new Uint8Array(0)): Uint8Array => concat(u32(8 + payload.length), ascii(type), payload);

/** The 16-byte content type of a JUMBF superbox: four letters, then the fixed JUMBF tail. */
const UUID_TAIL = Uint8Array.of(0x00, 0x11, 0x00, 0x10, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71);
const uuid = (fourcc: string): Uint8Array => concat(ascii(fourcc), UUID_TAIL);

const jumd = (fourcc: string, label: string): Uint8Array => box('jumd', concat(uuid(fourcc), Uint8Array.of(0x03), ascii(label), Uint8Array.of(0)));
export const superbox = (fourcc: string, label: string, ...children: Uint8Array[]): Uint8Array => box('jumb', concat(jumd(fourcc, label), ...children));
const cborBox = (value: CborValue): Uint8Array => box('cbor', cborEncode(value));

export interface ActionSpec {
  action?: string;
  digitalSourceType?: string;
  /** Extra data on the action, such as deeply nested arrays for the data limit. */
  parameters?: CborValue;
}

export interface ManifestOptions {
  urn?: string;
  actionsLabel?: 'c2pa.actions' | 'c2pa.actions.v2';
  actions?: ActionSpec[];
  /** Version 2 action templates. */
  templates?: ActionSpec[];
  signature?: Uint8Array;
  /** Extra assertion superboxes, placed in the assertion store. */
  extraAssertions?: Uint8Array[];
  /** Extra boxes placed directly inside the manifest. */
  extraChildren?: Uint8Array[];
}

const action = (a: ActionSpec): CborValue => ({
  action: a.action ?? 'c2pa.created',
  ...(a.digitalSourceType ? { digitalSourceType: a.digitalSourceType } : {}),
  ...(a.parameters !== undefined ? { parameters: a.parameters } : {}),
});

export function manifest(o: ManifestOptions = {}): Uint8Array {
  const label = o.actionsLabel ?? 'c2pa.actions';
  const data: { [key: string]: CborValue } = { actions: (o.actions ?? [{}]).map(action) };
  if (o.templates) data.templates = o.templates.map(action);
  const assertions = superbox('c2as', 'c2pa.assertions', superbox('cbor', label, cborBox(data)), ...(o.extraAssertions ?? []));
  const claim = superbox('c2cl', label === 'c2pa.actions.v2' ? 'c2pa.claim.v2' : 'c2pa.claim', cborBox({ instanceID: 'xmp:iid:test', 'dc:title': 'Test' }));
  const signature = superbox('c2cs', 'c2pa.signature', cborBox(new CborTag(18, [Uint8Array.of(0xa1, 0x01, 0x26), {}, null, o.signature ?? new Uint8Array(64)])));
  return superbox('c2ma', o.urn ?? 'urn:c2pa:test', assertions, claim, signature, ...(o.extraChildren ?? []));
}

/** A manifest store. The last manifest in it is the active one. */
export const manifestStore = (...manifests: Uint8Array[]): Uint8Array => superbox('c2pa', 'c2pa', ...manifests);

/** `count` superboxes inside each other, around one small box. */
export function nestedSuperboxes(count: number): Uint8Array {
  let inner: Uint8Array = box('free');
  for (let i = 0; i < count; i++) inner = superbox('cbor', `n${i}`, inner);
  return inner;
}

/** An ingredient assertion that points at an earlier manifest in the same store. */
export const ingredientAssertion = (urn: string): Uint8Array =>
  superbox('cbor', 'c2pa.ingredient.v3', cborBox({ relationship: 'parentOf', activeManifest: { url: `self#jumbf=/c2pa/${urn}` } }));

const BOX_INSTANCE = 0x0211;
/** A continuation fragment is 8 bytes of JP, instance and sequence, 8 bytes of repeated box header, then data, inside a 65,533 byte payload. */
const MAX_FRAGMENT = 65_533 - 8 - 8;

/** A JPEG with the store spread over APP11 segments: JP, instance number, sequence number, box bytes. */
export function jpegWithManifest(store: Uint8Array, fragmentSize = MAX_FRAGMENT): Uint8Array {
  if (fragmentSize > MAX_FRAGMENT) throw new Error('fragment too large for one segment');
  const header = store.subarray(0, 8); // LBox and TBox, repeated at the start of every continuation fragment
  const payloads: Uint8Array[] = [];
  for (let at = 0, n = 1; at < store.length; at += fragmentSize, n++) {
    const slice = store.subarray(at, at + fragmentSize);
    payloads.push(concat(ascii('JP'), u16(BOX_INSTANCE), u32(n), n > 1 ? header : new Uint8Array(0), slice));
  }
  return insertAfterApp0(baseJpeg(), payloads.map((p) => segment(0xeb, p)));
}

/** A PNG whose caBX chunk holds the store, before the image data. */
export const pngWithManifest = (store: Uint8Array, extra: Uint8Array[] = []): Uint8Array => simplePng({ before: [chunk('caBX', store), ...extra] });

/** Collects the APP11 fragments of a JPEG, checks them, and joins them back into the box bytes. */
export function reassembleApp11(jpeg: Uint8Array): Uint8Array {
  const parts = listSegments(jpeg)
    .segments.filter((s) => s.marker === 0xeb && Buffer.from(s.data.subarray(0, 2)).toString('latin1') === 'JP')
    .map((s) => ({ en: readU16(s.data, 2), z: readU32(s.data, 4), body: s.data.subarray(8) }));
  if (!parts.length) throw new Error('no APP11 fragments');
  if (new Set(parts.map((p) => p.en)).size !== 1) throw new Error('fragments of more than one box instance');
  parts.sort((a, b) => a.z - b.z);
  parts.forEach((p, i) => {
    if (p.z !== i + 1) throw new Error('sequence numbers are not 1 to N');
  });
  const first = parts[0].body;
  const out = [first];
  for (const p of parts.slice(1)) {
    if (!equal(p.body.subarray(0, 8), first.subarray(0, 8))) throw new Error('a continuation fragment does not repeat the box header');
    out.push(p.body.subarray(8));
  }
  return concat(...out);
}

export interface BoxNode {
  type: string;
  offset: number;
  length: number;
  payload: Uint8Array;
  children: BoxNode[];
  /** For a superbox: the content type letters and the label from its description box. */
  fourcc?: string;
  label?: string;
}

/** Reads a run of boxes. A `jumb` superbox is read into its description box and child boxes. */
export function boxTree(bytes: Uint8Array, base = 0): BoxNode[] {
  const out: BoxNode[] = [];
  let at = 0;
  while (at < bytes.length) {
    if (at + 8 > bytes.length) throw new Error('truncated box header');
    const length = readU32(bytes, at);
    if (length < 8 || at + length > bytes.length) throw new Error('box length past the end');
    const type = Buffer.from(bytes.subarray(at + 4, at + 8)).toString('latin1');
    const payload = bytes.subarray(at + 8, at + length);
    const node: BoxNode = { type, offset: base + at, length, payload, children: [] };
    if (type === 'jumb') {
      node.children = boxTree(payload, base + at + 8);
      const desc = node.children.find((c) => c.type === 'jumd');
      if (desc) {
        node.fourcc = Buffer.from(desc.payload.subarray(0, 4)).toString('latin1');
        node.label = Buffer.from(desc.payload.subarray(17, desc.payload.indexOf(0, 17))).toString('latin1');
      }
    }
    out.push(node);
    at += length;
  }
  return out;
}

/** The deepest nesting of superboxes: a lone superbox is 1. */
export function maxBoxDepth(nodes: BoxNode[]): number {
  const depth = (n: BoxNode): number => (n.type === 'jumb' ? 1 + Math.max(0, ...n.children.map(depth)) : 0);
  return Math.max(0, ...nodes.map(depth));
}

export interface ManifestInfo {
  label?: string;
  actionsLabel?: string;
  /** The decoded data of the actions assertion. */
  actionsData?: CborValue;
  /** The source type of each action, or null where an action has none. */
  sourceTypes: Array<string | null>;
  templateSourceTypes: string[];
  signatureBytes?: Uint8Array;
}

const cborOf = (n: BoxNode): CborValue => cborDecode(n.children.find((c) => c.type === 'cbor')!.payload);

/** Reads the manifests of a store the way a person would, to check what a fixture holds. */
export function sourceTypesOfStore(roots: BoxNode[]): { manifests: ManifestInfo[]; deepestData?: CborValue } {
  const store = roots.find((r) => r.fourcc === 'c2pa');
  if (!store) throw new Error('no manifest store');
  const manifests: ManifestInfo[] = [];
  let deepestData: CborValue | undefined;
  for (const m of store.children.filter((c) => c.fourcc === 'c2ma')) {
    const info: ManifestInfo = { label: m.label, sourceTypes: [], templateSourceTypes: [] };
    const assertionStore = m.children.find((c) => c.fourcc === 'c2as');
    for (const a of assertionStore?.children.filter((c) => c.type === 'jumb') ?? []) {
      if (a.label?.startsWith('c2pa.actions')) {
        info.actionsLabel = a.label;
        const data = cborOf(a) as { actions?: Array<{ digitalSourceType?: string; parameters?: CborValue }>; templates?: Array<{ digitalSourceType?: string }> };
        info.actionsData = data;
        deepestData = data.actions?.find((x) => x.parameters !== undefined)?.parameters;
        info.sourceTypes = (data.actions ?? []).map((x) => x.digitalSourceType ?? null);
        info.templateSourceTypes = (data.templates ?? []).map((x) => x.digitalSourceType).filter((x): x is string => typeof x === 'string');
      }
    }
    const sig = m.children.find((c) => c.fourcc === 'c2cs');
    if (sig) info.signatureBytes = ((cborOf(sig) as CborTag).value as CborValue[])[3] as Uint8Array;
    manifests.push(info);
  }
  return { manifests, deepestData };
}
