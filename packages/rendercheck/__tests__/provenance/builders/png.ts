/**
 * Writes PNG files from chunks, and reads them back chunk by chunk. The reader is deliberately
 * small and separate from the provenance reader that will be built later, so it can act as an
 * independent witness that a fixture holds what its builder meant it to hold.
 *
 * Deflated bytes can differ between Node and zlib builds, so tests compare two builds made on the
 * same machine and never against stored hashes.
 */
import zlib from 'node:zlib';
import { concat, latin1, readU32, u32, utf8 } from './bytes';

export const PNG_SIGNATURE = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** One chunk: length, type, data and a correct checksum. */
export function chunk(type: string, data: Uint8Array = new Uint8Array(0)): Uint8Array {
  const typed = concat(latin1(type), data);
  return concat(u32(data.length), typed, u32(crc32(typed)));
}

export const ihdr = (width = 1, height = 1): Uint8Array => chunk('IHDR', concat(u32(width), u32(height), Uint8Array.of(8, 2, 0, 0, 0)));

/** Image data for a 1 by 1 RGB image of one colour. */
export const idat = (rgb: [number, number, number] = [255, 255, 255]): Uint8Array =>
  chunk('IDAT', Uint8Array.from(zlib.deflateSync(Buffer.from([0, ...rgb]))));

export const iend = (): Uint8Array => chunk('IEND');

/** A `tEXt` chunk: Latin-1 keyword, a zero byte, Latin-1 text. */
export const textChunk = (key: string, value: string): Uint8Array => chunk('tEXt', concat(latin1(key), Uint8Array.of(0), latin1(value)));

/** A valid zlib header followed by bytes that are not a valid deflate block. */
export const DAMAGED_DEFLATE = Uint8Array.of(0x78, 0x9c, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff);

/** A `zTXt` chunk with a keyword and compressed bytes given as they are, even if they are damaged. */
export const ztxtRaw = (key: string, compressed: Uint8Array): Uint8Array => chunk('zTXt', concat(latin1(key), Uint8Array.of(0, 0), compressed));

/** A `zTXt` chunk: keyword, zero, compression method 0, deflated Latin-1 text. */
export const ztxtChunk = (key: string, value: string): Uint8Array =>
  chunk('zTXt', concat(latin1(key), Uint8Array.of(0, 0), Uint8Array.from(zlib.deflateSync(Buffer.from(latin1(value))))));

/** An `iTXt` chunk: UTF-8 text, optionally deflated. */
export function itxtChunk(key: string, value: string, compressed = false): Uint8Array {
  const body = compressed ? Uint8Array.from(zlib.deflateSync(Buffer.from(utf8(value)))) : utf8(value);
  return chunk('iTXt', concat(latin1(key), Uint8Array.of(0, compressed ? 1 : 0, 0, 0, 0), body));
}

/** A whole PNG: signature, the given chunks in order, and optional bytes after the last one. */
export function png(chunks: Uint8Array[], trailing: Uint8Array = new Uint8Array(0)): Uint8Array {
  return concat(PNG_SIGNATURE, ...chunks, trailing);
}

/** The simplest valid PNG with extra chunks placed before the image data or after it. */
export function simplePng(options: { before?: Uint8Array[]; afterImage?: Uint8Array[]; pixel?: [number, number, number]; trailing?: Uint8Array } = {}): Uint8Array {
  return png([ihdr(), ...(options.before ?? []), idat(options.pixel), ...(options.afterImage ?? []), iend()], options.trailing);
}

export interface ReadChunk {
  type: string;
  length: number;
  data: Uint8Array;
  crcOk: boolean;
}

export interface ReadResult {
  chunks: ReadChunk[];
  /** Bytes after the first IEND chunk. */
  trailing: Uint8Array;
  error?: string;
}

/** Lists the chunks of a PNG and checks each checksum. Stops at the first IEND or the first fault. */
export function readChunks(bytes: Uint8Array): ReadResult {
  const chunks: ReadChunk[] = [];
  const empty = new Uint8Array(0);
  if (bytes.length < 8 || !PNG_SIGNATURE.every((b, i) => bytes[i] === b)) return { chunks, trailing: empty, error: 'not a png' };
  let at = 8;
  while (at < bytes.length) {
    if (bytes.length - at < 12) return { chunks, trailing: empty, error: 'length past end of file' };
    const length = readU32(bytes, at);
    if (at + 12 + length > bytes.length) return { chunks, trailing: empty, error: 'length past end of file' };
    const type = Buffer.from(bytes.subarray(at + 4, at + 8)).toString('latin1');
    const data = bytes.subarray(at + 8, at + 8 + length);
    const crcOk = readU32(bytes, at + 8 + length) === crc32(bytes.subarray(at + 4, at + 8 + length));
    chunks.push({ type, length, data, crcOk });
    at += 12 + length;
    if (type === 'IEND') return { chunks, trailing: bytes.subarray(at) };
  }
  return { chunks, trailing: empty, error: chunks.length ? 'no IEND chunk' : undefined };
}

export interface ReadText {
  type: string;
  key: string;
  value: string;
  /** Whether the stored text was deflated (always true for zTXt). */
  compressed: boolean;
}

const indexOfZero = (b: Uint8Array, from: number): number => {
  const i = b.indexOf(0, from);
  if (i < 0) throw new Error('text chunk without its zero byte');
  return i;
};

/** Decodes a tEXt, zTXt or iTXt chunk into its keyword and text. */
export function readTextChunk(c: ReadChunk): ReadText {
  const d = c.data;
  const keyEnd = indexOfZero(d, 0);
  const key = Buffer.from(d.subarray(0, keyEnd)).toString('latin1');
  if (c.type === 'tEXt') return { type: c.type, key, value: Buffer.from(d.subarray(keyEnd + 1)).toString('latin1'), compressed: false };
  if (c.type === 'zTXt') {
    const inflated = zlib.inflateSync(Buffer.from(d.subarray(keyEnd + 2)));
    return { type: c.type, key, value: inflated.toString('latin1'), compressed: true };
  }
  if (c.type !== 'iTXt') throw new Error(`not a text chunk: ${c.type}`);
  const compressed = d[keyEnd + 1] === 1;
  const langEnd = indexOfZero(d, keyEnd + 3);
  const translatedEnd = indexOfZero(d, langEnd + 1);
  const body = Buffer.from(d.subarray(translatedEnd + 1));
  return { type: c.type, key, value: (compressed ? zlib.inflateSync(body) : body).toString('utf8'), compressed };
}
