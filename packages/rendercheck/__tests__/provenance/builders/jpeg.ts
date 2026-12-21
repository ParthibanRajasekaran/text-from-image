/**
 * Builds JPEG files by inserting metadata segments into a real baseline JPEG made by jpeg-js,
 * and reads segments back with a plain walker. The walker is separate from the provenance reader
 * that will be built later, so it is an independent witness for the fixtures.
 */
import * as jpegjs from 'jpeg-js';
import { concat, ascii, readU16, u16, utf8 } from './bytes';

export const XMP_HEADER = 'http://ns.adobe.com/xap/1.0/\0';

/** An 8 by 8 grey baseline JPEG: JFIF header, tables, one scan, end marker. */
export function baseJpeg(shade = 200): Uint8Array {
  const data = Buffer.alloc(8 * 8 * 4, shade);
  return Uint8Array.from(jpegjs.encode({ data, width: 8, height: 8 }, 90).data);
}

/** One marker segment: FF, marker, length (including its own two bytes), payload. */
export function segment(marker: number, payload: Uint8Array): Uint8Array {
  if (payload.length > 65533) throw new Error('segment payload too large');
  return concat(Uint8Array.of(0xff, marker), u16(payload.length + 2), payload);
}

export const xmpSegment = (xmp: string): Uint8Array => segment(0xe1, concat(ascii(XMP_HEADER), utf8(xmp)));

/** An APP2 multi-picture segment: the identifier followed by a minimal empty TIFF structure. */
export const mpfSegment = (): Uint8Array => segment(0xe2, concat(ascii('MPF\0'), ascii('II*\0'), Uint8Array.of(8, 0, 0, 0, 0, 0)));

/** An EXIF segment whose only entry is an ASCII ImageDescription (tag 0x010E) holding the text. */
export function exifSegment(text: string): Uint8Array {
  const str = concat(ascii(text), Uint8Array.of(0));
  const le32 = (n: number) => Uint8Array.of(n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff);
  const tiff = concat(
    ascii('II'), Uint8Array.of(0x2a, 0x00), le32(8), // header, first IFD at 8
    Uint8Array.of(1, 0), // one entry
    Uint8Array.of(0x0e, 0x01, 0x02, 0x00), le32(str.length), le32(26), // tag, ASCII, count, offset of the text
    le32(0), // no next IFD
    str,
  );
  return segment(0xe1, concat(ascii('Exif\0\0'), tiff));
}

/** Puts segments right after the first (JFIF) segment of a JPEG. */
export function insertAfterApp0(jpeg: Uint8Array, segments: Uint8Array[]): Uint8Array {
  if (jpeg[2] !== 0xff || jpeg[3] !== 0xe0) throw new Error('expected a JFIF segment first');
  const at = 2 + 2 + readU16(jpeg, 4);
  return concat(jpeg.subarray(0, at), ...segments, jpeg.subarray(at));
}

export const appendAfterEnd = (jpeg: Uint8Array, extra: Uint8Array): Uint8Array => concat(jpeg, extra);

export interface JpegSegment {
  marker: number;
  offset: number;
  /** The payload, without the marker and length. */
  data: Uint8Array;
}

export interface JpegRead {
  segments: JpegSegment[];
  /** Offset of the EOI marker, or -1 if there is none. */
  eoiAt: number;
  /** Bytes after the EOI marker. */
  trailing: Uint8Array;
  error?: string;
}

/** Lists the segments of a JPEG, skipping the entropy-coded data after a scan header. */
export function listSegments(bytes: Uint8Array): JpegRead {
  const none = new Uint8Array(0);
  const segments: JpegSegment[] = [];
  if (bytes.length < 2 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return { segments, eoiAt: -1, trailing: none, error: 'not a jpeg' };
  let pos = 2;
  while (pos < bytes.length) {
    if (bytes[pos] !== 0xff) return { segments, eoiAt: -1, trailing: none, error: 'expected a marker' };
    const marker = bytes[pos + 1];
    if (marker === 0xd9) return { segments, eoiAt: pos, trailing: bytes.subarray(pos + 2) };
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      pos += 2;
      continue;
    }
    if (pos + 4 > bytes.length) return { segments, eoiAt: -1, trailing: none, error: 'truncated segment header' };
    const length = readU16(bytes, pos + 2);
    if (length < 2 || pos + 2 + length > bytes.length) return { segments, eoiAt: -1, trailing: none, error: 'segment length past end of file' };
    segments.push({ marker, offset: pos, data: bytes.subarray(pos + 4, pos + 2 + length) });
    pos += 2 + length;
    if (marker === 0xda) {
      // Entropy-coded data: 0xFF00 is a stuffed byte and 0xFFD0 to 0xFFD7 are restart markers.
      while (pos < bytes.length) {
        if (bytes[pos] === 0xff) {
          const next = bytes[pos + 1];
          if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
            pos += 2;
            continue;
          }
          break;
        }
        pos++;
      }
    }
  }
  return { segments, eoiAt: -1, trailing: none, error: 'no end marker' };
}

/** The text of every XMP packet in APP1 segments, in file order. */
export function xmpPacketsOf(bytes: Uint8Array): string[] {
  return listSegments(bytes)
    .segments.filter((s) => s.marker === 0xe1 && Buffer.from(s.data.subarray(0, XMP_HEADER.length)).toString('latin1') === XMP_HEADER)
    .map((s) => Buffer.from(s.data.subarray(XMP_HEADER.length)).toString('utf8'));
}
