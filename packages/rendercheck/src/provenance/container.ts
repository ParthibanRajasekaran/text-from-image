/**
 * Container walkers for PNG and JPEG (design decision 4). They are pure functions over bytes,
 * never throw, and do no interpretation of text, XMP or manifest content: they only hand back the
 * pieces a later reader needs, in file order.
 *
 * A walker stops on the first container error and keeps the items read so far; deciding what an
 * error means for the outcome is the caller's job. Warnings are the plain strings
 * `trailing_data`, `scan_incomplete` and `embedded_image_not_scanned`.
 */
import { MAX_CHUNKS } from './limits';

export type Format = 'png' | 'jpeg' | 'empty' | 'unsupported';

export interface PngChunk {
  type: 'tEXt' | 'zTXt' | 'iTXt' | 'caBX';
  /** The chunk data only, without length, type or checksum. */
  data: Uint8Array;
}

export type JpegItem =
  | { kind: 'xmp'; data: Uint8Array }
  | { kind: 'jumbf'; instance: number; sequence: number; data: Uint8Array };

export interface WalkResult<T> {
  items: T[];
  warnings: string[];
  error?: string;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const XMP_HEADER = 'http://ns.adobe.com/xap/1.0/\0';
const MPF_HEADER = 'MPF\0';

const E_NOT_PNG = 'malformed container: not a PNG file';
const E_NOT_JPEG = 'malformed container: not a JPEG file';
const E_PNG_LENGTH = 'malformed container: chunk length runs past the end of the file';
const E_PNG_NO_END = 'malformed container: the file ends without an IEND chunk';
const E_JPEG_LENGTH = 'malformed container: segment length runs past the end of the file';
const E_JPEG_BAD_LENGTH = 'malformed container: segment length is smaller than its own size';
const E_JPEG_MARKER = 'malformed container: expected a marker';
const E_JPEG_NO_END = 'malformed container: the file ends without an end of image marker';

const startsWith = (bytes: Uint8Array, at: number, text: string): boolean => {
  if (at + text.length > bytes.length) return false;
  for (let i = 0; i < text.length; i++) if (bytes[at + i] !== text.charCodeAt(i)) return false;
  return true;
};

/** The format, decided by the leading bytes only. */
export function sniff(bytes: Uint8Array): Format {
  if (bytes.length === 0) return 'empty';
  // A short file fails the signature comparison because missing bytes read as undefined.
  if (PNG_SIGNATURE.every((b, i) => bytes[i] === b)) return 'png';
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg';
  return 'unsupported';
}

const readU32 = (b: Uint8Array, at: number): number => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;
const readU16 = (b: Uint8Array, at: number): number => (b[at] << 8) | b[at + 1];

const KEPT_PNG_TYPES = new Set(['tEXt', 'zTXt', 'iTXt', 'caBX']);

export function walkPng(bytes: Uint8Array): WalkResult<PngChunk> {
  const items: PngChunk[] = [];
  const warnings: string[] = [];
  if (sniff(bytes) !== 'png') return { items, warnings, error: E_NOT_PNG };
  let at = PNG_SIGNATURE.length;
  let count = 0;
  while (at < bytes.length) {
    if (count >= MAX_CHUNKS) {
      warnings.push('scan_incomplete');
      return { items, warnings };
    }
    if (bytes.length - at < 12) return { items, warnings, error: E_PNG_LENGTH };
    const length = readU32(bytes, at);
    // 12 = length + type + checksum. Compared by subtraction so no sum can exceed the safe range.
    if (length > bytes.length - at - 12) return { items, warnings, error: E_PNG_LENGTH };
    const type = String.fromCharCode(bytes[at + 4], bytes[at + 5], bytes[at + 6], bytes[at + 7]);
    count++;
    if (type === 'IEND') {
      if (at + 12 + length < bytes.length) warnings.push('trailing_data');
      return { items, warnings };
    }
    if (KEPT_PNG_TYPES.has(type)) items.push({ type: type as PngChunk['type'], data: bytes.subarray(at + 8, at + 8 + length) });
    at += 12 + length;
  }
  return { items, warnings, error: E_PNG_NO_END };
}

/** Markers that stand alone, with no length field: TEM, RST0 to RST7, SOI and EOI. */
const isStandalone = (m: number): boolean => m === 0x01 || (m >= 0xd0 && m <= 0xd9);

export function walkJpeg(bytes: Uint8Array): WalkResult<JpegItem> {
  const items: JpegItem[] = [];
  const warnings: string[] = [];
  if (sniff(bytes) !== 'jpeg') return { items, warnings, error: E_NOT_JPEG };
  let at = 2;
  let count = 0;
  let sawMpf = false;
  while (at < bytes.length) {
    if (bytes[at] !== 0xff) return { items, warnings, error: E_JPEG_MARKER };
    // Fill bytes: any run of 0xFF before the marker code.
    while (at + 1 < bytes.length && bytes[at + 1] === 0xff) at++;
    if (at + 1 >= bytes.length) break;
    const marker = bytes[at + 1];
    if (marker === 0x00) return { items, warnings, error: E_JPEG_MARKER };
    if (count >= MAX_CHUNKS) {
      warnings.push('scan_incomplete');
      return { items, warnings };
    }
    count++;
    if (marker === 0xd9) {
      if (at + 2 < bytes.length) warnings.push('trailing_data');
      return { items, warnings };
    }
    if (isStandalone(marker)) {
      at += 2;
      continue;
    }
    if (at + 4 > bytes.length) return { items, warnings, error: E_JPEG_LENGTH };
    const length = readU16(bytes, at + 2);
    if (length < 2) return { items, warnings, error: E_JPEG_BAD_LENGTH };
    if (at + 2 + length > bytes.length) return { items, warnings, error: E_JPEG_LENGTH };
    const start = at + 4;
    const end = at + 2 + length;
    if (marker === 0xe1 && startsWith(bytes, start, XMP_HEADER) && start + XMP_HEADER.length <= end) {
      items.push({ kind: 'xmp', data: bytes.subarray(start + XMP_HEADER.length, end) });
    } else if (marker === 0xeb && end - start >= 8 && bytes[start] === 0x4a && bytes[start + 1] === 0x50) {
      items.push({ kind: 'jumbf', instance: readU16(bytes, start + 2), sequence: readU32(bytes, start + 4), data: bytes.subarray(start + 8, end) });
    } else if (marker === 0xe2 && !sawMpf && startsWith(bytes, start, MPF_HEADER) && start + MPF_HEADER.length <= end) {
      sawMpf = true;
      warnings.push('embedded_image_not_scanned');
    }
    at = end;
    if (marker === 0xda) {
      // Entropy-coded data: FF00 is a stuffed byte, FFD0 to FFD7 are restart markers, and any
      // other FFxx ends it. Stuffing and restarts are part of the scan, so they are not counted.
      while (at < bytes.length) {
        if (bytes[at] !== 0xff) {
          at++;
          continue;
        }
        if (at + 1 >= bytes.length) break; // a lone FF at the end: the marker loop reports the missing end
        const next = bytes[at + 1];
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) at += 2;
        else if (next === 0xff) at++;
        else break;
      }
    }
  }
  return { items, warnings, error: E_JPEG_NO_END };
}
