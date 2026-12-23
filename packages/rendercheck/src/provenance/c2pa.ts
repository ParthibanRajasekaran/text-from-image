/**
 * Reads the source types out of a C2PA manifest store, and joins JPEG APP11 fragments back into
 * the store they carry. Nothing is validated: signatures and certificates are never looked at, and
 * a manifest is only ever "present, signature not validated". Written from the layout checked in
 * task 1.1 and the ai-image-provenance spec. Pure functions over bytes that never throw.
 *
 * Choices where the spec or the layout leaves room (each is covered by a test):
 * - The store must be exactly one box. Bytes after it make it unreadable.
 * - A box length of 0 or 1 (to the end of the data, or an extended length) is unreadable.
 * - Only the first-level children of the store whose content type is `c2ma` are manifests; the
 *   last of them is the active one. Earlier manifests are checked for box structure and depth but
 *   never decoded.
 * - Only assertions in the manifest's assertion store (`c2as`) are read. A label matches when it
 *   is `c2pa.actions` or `c2pa.actions.v2`, optionally followed by `__` and digits (the form
 *   C2PA gives a repeated assertion).
 * - Within one actions assertion the result lists every action's `digitalSourceType`, then every
 *   action template's, so the list does not depend on map key order. Values that are not text are
 *   ignored. Values are returned raw: deciding whether one is an AI claim is done elsewhere.
 * - `ingredientsPresent` is true when the store holds more than one manifest, or the active
 *   manifest has an ingredient assertion (`c2pa.ingredient`, with an optional `.vN` and `__N`).
 * - Reassembly fails as a whole when any one box instance is bad: the active store could be in the
 *   bad one, so no other store is trusted. Stores come out in the order their instances first appear.
 */
import { MAX_BOX_DEPTH, MAX_MANIFEST_BYTES } from './limits';
import { decodeCbor } from './cbor';
import { C2PA_NOT_VALIDATED } from './report';

export type ManifestRead = { ok: true; sourceTypes: string[]; ingredientsPresent: boolean } | { ok: false; reason: string };

export type JpegJumbf = { kind: 'jumbf'; instance: number; sequence: number; data: Uint8Array };

export interface Validator {
  validate(store: Uint8Array): { validation: 'not_performed' };
}

/** The only validator in v1: it looks at nothing and always says that no validation was performed. */
export const noValidation: Validator = {
  validate: () => ({ validation: 'not_performed' }),
};

export const C2PA_SIGNAL_DESCRIPTION: string = C2PA_NOT_VALIDATED;

class Stop extends Error {}
const stop = (reason: string): never => {
  throw new Stop(reason);
};

interface BoxNode {
  type: string;
  start: number;
  end: number;
  children: BoxNode[];
  /** For a superbox: the content type letters and label of its description box. */
  fourcc: string;
  label: string;
}

const ascii = (b: Uint8Array, from: number, to: number): string => {
  let s = '';
  for (let i = from; i < to; i++) s += String.fromCharCode(b[i]);
  return s;
};

/** Reads the run of boxes in bytes[start, end). `depth` is the number of superboxes around it. */
function parseBoxes(b: Uint8Array, view: DataView, start: number, end: number, depth: number): BoxNode[] {
  const out: BoxNode[] = [];
  let at = start;
  while (at < end) {
    if (end - at < 8) stop('box header is cut off');
    const size = view.getUint32(at);
    if (size === 1) stop('extended box length is not supported');
    if (size < 8) stop('box length is zero or smaller than its header');
    if (size > end - at) stop('box length runs past the end of its container');
    const type = ascii(b, at + 4, at + 8);
    const node: BoxNode = { type, start: at + 8, end: at + size, children: [], fourcc: '', label: '' };
    if (type === 'jumb') {
      if (depth + 1 > MAX_BOX_DEPTH) stop('boxes are nested deeper than the box depth limit');
      node.children = parseBoxes(b, view, at + 8, at + size, depth + 1);
      const desc = node.children[0];
      if (desc && desc.type === 'jumd' && desc.end - desc.start >= 17) {
        node.fourcc = ascii(b, desc.start, desc.start + 4);
        if (b[desc.start + 16] & 0x02) {
          let stopAt = desc.start + 17;
          while (stopAt < desc.end && b[stopAt] !== 0) stopAt++;
          node.label = ascii(b, desc.start + 17, stopAt);
        }
      }
    }
    out.push(node);
    at += size;
  }
  return out;
}

const ACTIONS = /^c2pa\.actions(\.v2)?(__\d+)?$/;
const INGREDIENT = /^c2pa\.ingredient(\.v\d+)?(__\d+)?$/;

const isSuper = (n: BoxNode, fourcc: string): boolean => n.type === 'jumb' && n.fourcc === fourcc;

function sourceTypesOf(data: unknown): string[] {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return [];
  const map = data as Record<string, unknown>;
  const out: string[] = [];
  for (const key of ['actions', 'templates']) {
    const list = map[key];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (typeof item !== 'object' || item === null || Array.isArray(item)) continue;
      const value = (item as Record<string, unknown>).digitalSourceType;
      if (typeof value === 'string') out.push(value);
    }
  }
  return out;
}

function read(store: Uint8Array): ManifestRead {
  if (store.length > MAX_MANIFEST_BYTES) return { ok: false, reason: 'manifest is larger than the 1 MiB limit' };
  const view = new DataView(store.buffer, store.byteOffset, store.byteLength);
  const top = parseBoxes(store, view, 0, store.length, 0);
  if (top.length !== 1) return { ok: false, reason: 'manifest store is not a single box' };
  const root = top[0];
  if (!isSuper(root, 'c2pa')) return { ok: false, reason: 'not a C2PA manifest store' };
  const manifests = root.children.filter((c) => isSuper(c, 'c2ma'));
  if (!manifests.length) return { ok: false, reason: 'no manifest found in the store' };
  const active = manifests[manifests.length - 1];

  const sourceTypes: string[] = [];
  let ingredientsPresent = manifests.length > 1;
  for (const assertionStore of active.children.filter((c) => isSuper(c, 'c2as'))) {
    for (const assertion of assertionStore.children) {
      if (assertion.type !== 'jumb') continue;
      if (INGREDIENT.test(assertion.label)) ingredientsPresent = true;
      if (!ACTIONS.test(assertion.label)) continue;
      const payloads = assertion.children.filter((c) => c.type === 'cbor');
      if (payloads.length > 1) return { ok: false, reason: 'actions assertion holds more than one cbor box' };
      const payload = payloads[0];
      if (!payload) continue;
      const decoded = decodeCbor(store.subarray(payload.start, payload.end));
      if (!decoded.ok) return { ok: false, reason: `actions data could not be read: ${decoded.reason}` };
      sourceTypes.push(...sourceTypesOf(decoded.value));
    }
  }
  return { ok: true, sourceTypes, ingredientsPresent };
}

/** Reads the manifest store (the `c2pa` superbox) found in a PNG caBX chunk or a reassembled JPEG APP11 payload. */
export function readManifestStore(store: Uint8Array): ManifestRead {
  try {
    return read(store);
  } catch (e) {
    return { ok: false, reason: e instanceof Stop ? e.message : 'manifest could not be read' };
  }
}

/**
 * Joins JPEG APP11 JUMBF fragments into stores. Fragments are grouped by box instance number and
 * ordered by sequence number, which must run 1 to N without gaps. Every continuation fragment
 * repeats the first fragment's 8 byte box header, which is stripped; a repeat that differs is an error.
 */
export function reassembleJumbf(items: JpegJumbf[]): { ok: true; stores: Uint8Array[] } | { ok: false; reason: string } {
  try {
    const groups = new Map<number, JpegJumbf[]>();
    for (const item of items) {
      const group = groups.get(item.instance);
      if (group) group.push(item);
      else groups.set(item.instance, [item]);
    }
    const stores: Uint8Array[] = [];
    for (const group of groups.values()) {
      group.sort((a, b) => a.sequence - b.sequence);
      group.forEach((f, i) => {
        if (f.sequence !== i + 1) stop('fragment sequence numbers are not 1 to N without gaps');
      });
      const first = group[0].data;
      if (first.length < 8) stop('first fragment is shorter than a box header');
      let total = first.length;
      for (const f of group.slice(1)) {
        if (f.data.length < 8) stop('continuation fragment is shorter than a box header');
        for (let i = 0; i < 8; i++) if (f.data[i] !== first[i]) stop('continuation fragment does not repeat the box header');
        total += f.data.length - 8;
      }
      if (total > MAX_MANIFEST_BYTES) stop('manifest is larger than the 1 MiB limit');
      const out = new Uint8Array(total);
      out.set(first, 0);
      let at = first.length;
      for (const f of group.slice(1)) {
        out.set(f.data.subarray(8), at);
        at += f.data.length - 8;
      }
      stores.push(out);
    }
    return { ok: true, stores };
  } catch (e) {
    return { ok: false, reason: e instanceof Stop ? e.message : 'fragments could not be joined' };
  }
}
