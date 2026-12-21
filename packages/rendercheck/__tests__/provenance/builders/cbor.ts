/**
 * A small CBOR encoder and decoder for the fixtures. The encoder is checked against the examples in
 * RFC 8949 appendix A. The decoder is recursive and only for tests: the real reader, built later,
 * must be iterative with limits.
 */
import { concat, utf8 } from './bytes';

export class CborTag {
  constructor(
    public readonly tag: number,
    public readonly value: CborValue,
  ) {}
}
export type CborValue = null | boolean | number | string | Uint8Array | CborTag | CborValue[] | { [key: string]: CborValue };

function head(major: number, n: number): Uint8Array {
  const m = major << 5;
  if (n < 24) return Uint8Array.of(m | n);
  if (n < 0x100) return Uint8Array.of(m | 24, n);
  if (n < 0x10000) return Uint8Array.of(m | 25, n >> 8, n & 0xff);
  if (n < 0x100000000) return Uint8Array.of(m | 26, (n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff);
  const out = new Uint8Array(9);
  out[0] = m | 27;
  new DataView(out.buffer).setBigUint64(1, BigInt(n));
  return out;
}

export function cborEncode(v: CborValue): Uint8Array {
  if (v === null) return Uint8Array.of(0xf6);
  if (v === true) return Uint8Array.of(0xf5);
  if (v === false) return Uint8Array.of(0xf4);
  if (typeof v === 'number') {
    if (Number.isInteger(v)) return v >= 0 ? head(0, v) : head(1, -1 - v);
    const out = new Uint8Array(9);
    out[0] = 0xfb;
    new DataView(out.buffer).setFloat64(1, v);
    return out;
  }
  if (typeof v === 'string') {
    const bytes = utf8(v);
    return concat(head(3, bytes.length), bytes);
  }
  if (v instanceof Uint8Array) return concat(head(2, v.length), v);
  if (v instanceof CborTag) return concat(head(6, v.tag), cborEncode(v.value));
  if (Array.isArray(v)) return concat(head(4, v.length), ...v.map(cborEncode));
  const keys = Object.keys(v);
  return concat(head(5, keys.length), ...keys.flatMap((k) => [cborEncode(k), cborEncode((v as Record<string, CborValue>)[k])]));
}

/** `depth` arrays inside each other, with null at the centre. */
export function nestedArrays(depth: number): Uint8Array {
  return concat(new Uint8Array(depth).fill(0x81), Uint8Array.of(0xf6));
}

/** The same nesting as `nestedArrays`, as a value to put inside other data before it is encoded. */
export function nestedArrayValue(depth: number): CborValue {
  let v: CborValue = null;
  for (let i = 0; i < depth; i++) v = [v];
  return v;
}

export function cborDecode(bytes: Uint8Array): CborValue {
  let at = 0;
  const arg = (info: number): number => {
    if (info < 24) return info;
    const size = { 24: 1, 25: 2, 26: 4, 27: 8 }[info as 24 | 25 | 26 | 27];
    if (!size) throw new Error(`unsupported additional info ${info}`);
    let n = 0;
    for (let i = 0; i < size; i++) n = n * 256 + bytes[at++];
    return n;
  };
  const item = (): CborValue => {
    const first = bytes[at++];
    const major = first >> 5;
    const info = first & 0x1f;
    if (major === 7) {
      if (info === 20) return false;
      if (info === 21) return true;
      if (info === 22) return null;
      if (info === 27) {
        const v = new DataView(bytes.buffer, bytes.byteOffset + at, 8).getFloat64(0);
        at += 8;
        return v;
      }
      throw new Error(`unsupported simple value ${info}`);
    }
    const n = arg(info);
    if (major === 0) return n;
    if (major === 1) return -1 - n;
    if (major === 2) return bytes.slice((at += n) - n, at);
    if (major === 3) return Buffer.from(bytes.subarray((at += n) - n, at)).toString('utf8');
    if (major === 4) return Array.from({ length: n }, item);
    if (major === 5) {
      const obj: { [key: string]: CborValue } = {};
      for (let i = 0; i < n; i++) obj[String(item())] = item();
      return obj;
    }
    return new CborTag(n, item());
  };
  return item();
}
