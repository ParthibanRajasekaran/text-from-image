/**
 * PNG text chunks: reading `tEXt`, `zTXt` and `iTXt`, and deciding whether a key and value are a
 * known image generator format (ComfyUI `prompt` and `workflow`, Automatic1111 `parameters`).
 * Pure functions over bytes. They never throw: damage comes back as `ok: false` with a reason.
 */
import zlib from 'node:zlib';
import { MAX_TEXT_VALUE_BYTES } from './limits';

/** A per-file allowance of inflated bytes, shared by every compressed chunk of one file. */
export interface InflateBudget {
  remaining: number;
}

export const INFLATE_BUDGET_REASON = 'inflate budget for the file is used up';

export type TextRead = { ok: true; key: string; value: string } | { ok: false; reason: string };

export type GeneratorMatch = { claim: true; format: 'comfyui-prompt' | 'comfyui-workflow' | 'a1111-parameters' } | null;

const MAX_KEY_BYTES = 79;

/** Deflate method 8 and a header check value that divides by 31: the only data zlib does work on. */
function validZlibHeader(b: Uint8Array): boolean {
  return b.length >= 2 && (b[0] & 0x0f) === 8 && ((b[0] << 8) | b[1]) % 31 === 0;
}

/** The most one byte of deflate data can expand to. */
const MAX_DEFLATE_RATIO = 1032;

const fail = (reason: string): TextRead => ({ ok: false, reason });
const latin1 = (b: Uint8Array): string => Buffer.from(b.buffer, b.byteOffset, b.byteLength).toString('latin1');
const utf8 = (b: Uint8Array): string => Buffer.from(b.buffer, b.byteOffset, b.byteLength).toString('utf8');

/**
 * Inflates zlib data, never producing more than MAX_TEXT_VALUE_BYTES or what is left of the budget.
 * The bytes produced are charged to the budget; a chunk that hits the cap is charged the cap, and a chunk
 * that fails is charged the most it could have produced.
 */
function inflateCapped(compressed: Uint8Array, budget?: InflateBudget): Uint8Array | string {
  const limited = budget !== undefined && budget.remaining < MAX_TEXT_VALUE_BYTES;
  if (budget && budget.remaining <= 0) return INFLATE_BUDGET_REASON;
  try {
    const out = zlib.inflateSync(compressed, { maxOutputLength: budget ? Math.min(MAX_TEXT_VALUE_BYTES, budget.remaining) : MAX_TEXT_VALUE_BYTES });
    if (budget) budget.remaining -= out.length;
    return out;
  } catch (e) {
    const code = (e as { code?: string } | null)?.code;
    if (code === 'ERR_BUFFER_TOO_LARGE' || e instanceof RangeError) {
      if (budget) {
        const charge = Math.min(MAX_TEXT_VALUE_BYTES, budget.remaining);
        budget.remaining -= charge;
      }
      return limited ? INFLATE_BUDGET_REASON : 'text chunk inflates past 1 MiB';
    }
    // zlib does not say how much it produced before it failed, so a damaged chunk is charged the most it
    // could have produced: deflate cannot expand more than 1032 times, and never more than the per-value cap.
    // Data that fails at the zlib header did no work, so it is charged nothing.
    if (budget && validZlibHeader(compressed)) budget.remaining -= Math.min(MAX_TEXT_VALUE_BYTES, budget.remaining, compressed.length * MAX_DEFLATE_RATIO);
    return 'damaged compressed text';
  }
}

/** chunkType is 'tEXt' | 'zTXt' | 'iTXt'; data is the chunk DATA only (no length, type or CRC). */
export function readTextChunk(chunkType: 'tEXt' | 'zTXt' | 'iTXt', data: Uint8Array, budget?: InflateBudget): TextRead {
  try {
    const keyEnd = data.indexOf(0);
    if (keyEnd < 0) return fail('text chunk has no key terminator');
    if (keyEnd < 1) return fail('text chunk has an empty key');
    if (keyEnd > MAX_KEY_BYTES) return fail('text chunk key is longer than 79 bytes');
    const key = latin1(data.subarray(0, keyEnd));

    if (chunkType === 'tEXt') {
      const text = data.subarray(keyEnd + 1);
      if (text.length > MAX_TEXT_VALUE_BYTES) return fail('text value is larger than 1 MiB');
      return { ok: true, key, value: latin1(text) };
    }

    if (chunkType === 'zTXt') {
      if (keyEnd + 1 >= data.length) return fail('zTXt chunk has no compression method');
      if (data[keyEnd + 1] !== 0) return fail('zTXt chunk has an unknown compression method');
      const out = inflateCapped(data.subarray(keyEnd + 2), budget);
      return typeof out === 'string' ? fail(out) : { ok: true, key, value: latin1(out) };
    }

    // iTXt: key, 0, flag, method, language tag, 0, translated keyword, 0, text.
    if (keyEnd + 2 >= data.length) return fail('iTXt chunk has no compression bytes');
    const flag = data[keyEnd + 1];
    const method = data[keyEnd + 2];
    if (flag !== 0 && flag !== 1) return fail('iTXt chunk has an unknown compression flag');
    if (flag === 1 && method !== 0) return fail('iTXt chunk has an unknown compression method');
    const langEnd = data.indexOf(0, keyEnd + 3);
    if (langEnd < 0) return fail('iTXt chunk has no language tag terminator');
    const translatedEnd = data.indexOf(0, langEnd + 1);
    if (translatedEnd < 0) return fail('iTXt chunk has no translated keyword terminator');
    const body = data.subarray(translatedEnd + 1);
    if (flag === 0) {
      if (body.length > MAX_TEXT_VALUE_BYTES) return fail('text value is larger than 1 MiB');
      return { ok: true, key, value: utf8(body) };
    }
    const out = inflateCapped(body, budget);
    return typeof out === 'string' ? fail(out) : { ok: true, key, value: utf8(out) };
  } catch {
    return fail('damaged text chunk');
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** JSON.parse that returns undefined on bad text or extreme nesting. Own `__proto__` keys stay plain data. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Decide if a key and value are a known generator format. Null means it is not a signal. */
export function recogniseGenerator(key: string, value: string): GeneratorMatch {
  if (typeof key !== 'string' || typeof value !== 'string') return null;
  try {
    if (key === 'prompt') {
      const v = parseJson(value);
      if (!isObject(v)) return null;
      const values = Object.values(v);
      if (values.length === 0) return null;
      return values.every((n) => isObject(n) && Object.prototype.hasOwnProperty.call(n, 'class_type')) ? { claim: true, format: 'comfyui-prompt' } : null;
    }
    if (key === 'workflow') {
      const v = parseJson(value);
      return isObject(v) && Object.prototype.hasOwnProperty.call(v, 'nodes') && Array.isArray(v.nodes) ? { claim: true, format: 'comfyui-workflow' } : null;
    }
    if (key === 'parameters') {
      return value.includes('Steps:') && value.includes('Sampler:') ? { claim: true, format: 'a1111-parameters' } : null;
    }
  } catch {
    return null;
  }
  return null;
}
