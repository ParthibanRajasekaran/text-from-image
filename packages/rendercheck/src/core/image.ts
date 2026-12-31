import { PNG } from 'pngjs';
import * as jpeg from 'jpeg-js';
import type { ImageDataLike } from './contrast';

export interface DecodedImage extends ImageDataLike {
  data: Uint8ClampedArray;
}

/** Pixels a decoded image may have: 100 million, which is 400 MB of RGBA and far above any screenshot. */
export const MAX_PIXELS = 100_000_000;

/** The size a PNG or JPEG declares in its header, read without decoding anything. */
function declaredSize(b: Buffer): { width: number; height: number } | undefined {
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = b[i + 1];
      if (marker === 0xff) {
        i++;
        continue;
      }
      // start-of-frame markers carry the size; C4 (huffman tables), C8 and CC are not frames
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return undefined;
}

/** Decode a PNG or JPEG screenshot to RGBA pixels. No native modules. Refuses an image that declares too many pixels. */
export function decodeImage(buffer: Uint8Array): DecodedImage {
  const b = Buffer.from(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const size = declaredSize(b);
  if (size && size.width * size.height > MAX_PIXELS) {
    throw new Error(`RenderCheck: the image is too large to read: it declares ${size.width}x${size.height} pixels and the limit is 100 million`);
  }
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const png = PNG.sync.read(b);
    return { data: new Uint8ClampedArray(png.data), width: png.width, height: png.height };
  }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8) {
    const img = jpeg.decode(b, { useTArray: true, formatAsRGBA: true });
    return { data: new Uint8ClampedArray(img.data), width: img.width, height: img.height };
  }
  throw new Error('RenderCheck: unsupported image format (expected PNG or JPEG)');
}
