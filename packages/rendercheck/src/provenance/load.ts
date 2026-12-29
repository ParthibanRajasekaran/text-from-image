/**
 * The only module that touches the file system. It never throws for an expected condition: every
 * outcome is a typed result. It does not reuse the lenient `loadImage`.
 */
import fs from 'node:fs';
import { MAX_BASE64_CHARS, MAX_FILE_BYTES } from './limits';

export type LoadResult =
  | { kind: 'bytes'; bytes: Uint8Array }
  | { kind: 'too_large'; size: number }
  | { kind: 'tool_error'; message: string };

const toolError = (message: string): LoadResult => ({ kind: 'tool_error', message });

/**
 * Opens with O_NONBLOCK so a named pipe cannot hang the open, checks the descriptor itself (not the
 * path, which could change in between), requires a regular file, rejects a size over the limit
 * before reading, and reads at most MAX_FILE_BYTES + 1 bytes.
 */
export function loadFile(filePath: string): LoadResult {
  let fd: number | undefined;
  try {
    fd = fs.openSync(filePath, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK);
    const st = fs.fstatSync(fd);
    if (!st.isFile()) return toolError('not a regular file');
    if (st.size > MAX_FILE_BYTES) return { kind: 'too_large', size: st.size };
    // The size can be wrong (a file that grew, or one that reports 0 such as /proc entries), so read
    // until end of file, growing up to the limit plus one byte. More than the limit is too large.
    const limit = MAX_FILE_BYTES + 1;
    let buf = Buffer.allocUnsafe(Math.min(Math.max(st.size, 1) + 1, limit));
    let got = 0;
    for (;;) {
      if (got === buf.length) {
        if (buf.length === limit) break;
        const bigger = Buffer.allocUnsafe(Math.min(buf.length * 2, limit));
        buf.copy(bigger, 0, 0, got);
        buf = bigger;
      }
      const n = fs.readSync(fd, buf, got, buf.length - got, null);
      if (n === 0) break;
      got += n;
    }
    if (got > MAX_FILE_BYTES) return { kind: 'too_large', size: got };
    return { kind: 'bytes', bytes: buf.subarray(0, got) };
  } catch (e) {
    return toolError(`cannot read file: ${(e as { code?: string }).code ?? 'error'}`);
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        /* nothing to do */
      }
    }
  }
}

const DATA_URI = /^data:image\/[A-Za-z0-9.+-]+(?:;[A-Za-z0-9.+=_-]+)*;base64,/;
const BASE64_BODY = /^[A-Za-z0-9+/]*={0,2}$/;

/**
 * Strict base64. Everything is checked on the string before any decoding: length limit, multiple of
 * four, alphabet, padding only at the end, and the decoded size worked out from the length.
 */
export function loadBase64(input: string): LoadResult {
  const text = input.replace(DATA_URI, '');
  if (text.length > MAX_BASE64_CHARS) return toolError('base64 input is too long');
  if (text.length % 4 !== 0) return toolError('base64 input length is not a multiple of four');
  if (!BASE64_BODY.test(text)) return toolError('input is not valid base64');
  const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0;
  const size = (text.length / 4) * 3 - padding;
  if (size > MAX_FILE_BYTES) return { kind: 'too_large', size };
  return { kind: 'bytes', bytes: new Uint8Array(Buffer.from(text, 'base64')) };
}
