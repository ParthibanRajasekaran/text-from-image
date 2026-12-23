/**
 * A small CBOR reader (RFC 8949) for C2PA assertion data. It decodes one item from untrusted bytes
 * and never throws. It is iterative, with an explicit stack, so nesting cannot overflow the call
 * stack; it enforces a data depth and an element budget; it accepts definite and indefinite
 * lengths; it skips tags and returns the tagged value; and every map it builds has a null
 * prototype and never gains a `__proto__` entry.
 *
 * Decisions on points the RFC leaves open:
 * - Bytes after the one top-level item make the read fail.
 * - A duplicate map key makes the read fail, so two readers cannot disagree about which value wins.
 * - A map entry whose key is not a text string is read for structure and then dropped.
 * - An entry whose key is `__proto__` is read for structure and then dropped.
 * - Depth counts containers only: the top-level item is level 1, and scalars and tags add no level.
 * - Every item head counts as one element, including tags and each chunk of an indefinite string.
 * - Integers beyond 2^53 - 1 come back as bigint; simple values other than false, true and null
 *   come back as undefined.
 */
import { MAX_DATA_DEPTH } from './limits';

export type CborRead = { ok: true; value: unknown } | { ok: false; reason: string };

export interface CborOptions {
  /** Deepest nesting of arrays and maps. Defaults to the documented data limit. */
  maxDepth?: number;
  /** Most items read before giving up. */
  maxElements?: number;
}

/** Default element budget: generous for real assertions, small enough to bound hostile input. */
export const MAX_CBOR_ELEMENTS = 200_000;

class Stop extends Error {}
const stop = (reason: string): never => {
  throw new Stop(reason);
};

const DROP = Symbol('drop');

interface Frame {
  map: boolean;
  /** Items (or pairs) still to come; -1 for an indefinite length. */
  left: number;
  array: unknown[];
  obj: Record<string, unknown>;
  key: string | typeof DROP | undefined;
  haveKey: boolean;
}

const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function half(bits: number): number {
  const sign = bits & 0x8000 ? -1 : 1;
  const exp = (bits >> 10) & 0x1f;
  const frac = bits & 0x3ff;
  if (exp === 0) return sign * frac * 2 ** -24;
  if (exp === 31) return frac ? NaN : sign * Infinity;
  return sign * (1 + frac / 1024) * 2 ** (exp - 15);
}

export function decodeCbor(bytes: Uint8Array, options: CborOptions = {}): CborRead {
  try {
    return { ok: true, value: run(bytes, options.maxDepth ?? MAX_DATA_DEPTH, options.maxElements ?? MAX_CBOR_ELEMENTS) };
  } catch (e) {
    return { ok: false, reason: e instanceof Stop ? e.message : 'CBOR could not be read' };
  }
}

function run(bytes: Uint8Array, maxDepth: number, maxElements: number): unknown {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 0;
  let elements = 0;
  const stack: Frame[] = [];
  let result: unknown;
  let done = false;

  const need = (n: number): void => {
    if (n > bytes.length - at) stop('CBOR ends before the item does');
  };
  const u8 = (): number => {
    need(1);
    return bytes[at++];
  };
  /** The argument of a head: a number, or a bigint above 2^53 - 1. */
  const argument = (info: number): number | bigint => {
    if (info < 24) return info;
    if (info === 24) return u8();
    if (info === 25) {
      need(2);
      at += 2;
      return view.getUint16(at - 2);
    }
    if (info === 26) {
      need(4);
      at += 4;
      return view.getUint32(at - 4);
    }
    if (info === 27) {
      need(8);
      const hi = view.getUint32(at);
      const lo = view.getUint32(at + 4);
      at += 8;
      return hi <= 0x1fffff ? hi * 4294967296 + lo : (BigInt(hi) << 32n) | BigInt(lo);
    }
    return stop('CBOR uses a reserved length form');
  };
  /** A declared length that must fit in the bytes that remain. `perItem` is the least bytes each entry needs. */
  const length = (info: number, perItem: number): number => {
    const n = argument(info);
    if (typeof n !== 'number' || n * perItem > bytes.length - at) return stop('CBOR declared length is larger than the data');
    return n;
  };
  const count = (): void => {
    if (++elements > maxElements) stop('CBOR has too many elements');
  };

  /** Hands a finished value to the container being built, closing containers that become complete. */
  const deliver = (first: unknown): void => {
    let value = first;
    for (;;) {
      const top = stack[stack.length - 1];
      if (!top) {
        result = value;
        done = true;
        return;
      }
      if (!top.map) {
        top.array.push(value);
      } else if (!top.haveKey) {
        top.key = typeof value === 'string' ? value : DROP;
        top.haveKey = true;
        return;
      } else {
        const key = top.key;
        if (typeof key === 'string' && key !== '__proto__') {
          if (Object.prototype.hasOwnProperty.call(top.obj, key)) stop('CBOR map has a duplicate key');
          top.obj[key] = value;
        }
        // Any other key (not text, or __proto__) is dropped, and repeats of it are not duplicates.
        top.haveKey = false;
        top.key = undefined;
      }
      if (top.left > 0) top.left--;
      if (top.left !== 0) return;
      stack.pop();
      value = top.map ? top.obj : top.array;
    }
  };

  const open = (map: boolean, left: number): void => {
    if (stack.length + 1 > maxDepth) stop('CBOR nesting is deeper than the data depth limit');
    const frame: Frame = { map, left, array: [], obj: Object.create(null) as Record<string, unknown>, key: undefined, haveKey: false };
    if (left === 0) {
      deliver(map ? frame.obj : frame.array);
      return;
    }
    stack.push(frame);
  };

  /** A string of chunks ending in a break; each chunk is a definite string of the same major type. */
  const chunks = (major: number): Uint8Array => {
    const parts: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const head = u8();
      if (head === 0xff) break;
      count();
      if (head >> 5 !== major || (head & 0x1f) === 31) stop('CBOR indefinite string holds a bad chunk');
      const n = length(head & 0x1f, 1);
      parts.push(bytes.subarray(at, at + n));
      at += n;
      total += n;
    }
    const out = new Uint8Array(total);
    let o = 0;
    for (const p of parts) {
      out.set(p, o);
      o += p.length;
    }
    return out;
  };

  let afterTag = false;
  while (!done) {
    const head = u8();
    const major = head >> 5;
    const info = head & 0x1f;

    if (head === 0xff) {
      const top = stack[stack.length - 1];
      if (afterTag) stop('CBOR break follows a tag');
      if (!top || top.left !== -1) stop('CBOR has a break outside an indefinite item');
      else if (top.map && top.haveKey) stop('CBOR map ends after a key');
      else {
        stack.pop();
        deliver(top.map ? top.obj : top.array);
      }
      continue;
    }

    count();
    if (major === 6) {
      if (info === 31) stop('CBOR tag has an indefinite length');
      argument(info);
      afterTag = true;
      continue;
    }
    afterTag = false;

    switch (major) {
      case 0: {
        const n = argument(info);
        deliver(n);
        break;
      }
      case 1: {
        const n = argument(info);
        deliver(typeof n === 'bigint' ? -1n - n : -1 - n);
        break;
      }
      case 2:
      case 3: {
        let data: Uint8Array;
        if (info === 31) data = chunks(major);
        else {
          const n = length(info, 1);
          data = bytes.slice(at, at + n);
          at += n;
        }
        deliver(major === 2 ? data : text.decode(data));
        break;
      }
      case 4:
        open(false, info === 31 ? -1 : length(info, 1));
        break;
      case 5:
        open(true, info === 31 ? -1 : length(info, 2));
        break;
      default: {
        // Major type 7: simple values and floats.
        if (info === 20) deliver(false);
        else if (info === 21) deliver(true);
        else if (info === 22) deliver(null);
        else if (info === 25) {
          need(2);
          at += 2;
          deliver(half(view.getUint16(at - 2)));
        } else if (info === 26) {
          need(4);
          at += 4;
          deliver(view.getFloat32(at - 4));
        } else if (info === 27) {
          need(8);
          at += 8;
          deliver(view.getFloat64(at - 8));
        } else if (info === 24) {
          if (u8() < 32) stop('CBOR two-byte simple value is below 32');
          deliver(undefined);
        } else if (info < 24) deliver(undefined);
        else stop('CBOR uses a reserved simple value');
      }
    }
  }
  if (afterTag) stop('CBOR tag has nothing after it');
  if (at !== bytes.length) stop('CBOR has trailing bytes after the item');
  return result;
}
