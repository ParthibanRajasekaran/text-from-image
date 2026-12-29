/**
 * Shared by the CLI and the MCP server: run one assertion and return a small, stable,
 * machine-readable result (no OCR internals), so an agent or a script can act on it.
 */
import { loadBase64, loadFile } from '../provenance/load';
import { MAX_FILE_BYTES } from '../provenance/limits';
import { validateOptions } from '../core/validate';
import { evaluateOcr, verifyText } from '../core/verify';
import { recognize } from '../core/ocr';
import type { AssertionOptions, FailureKind, Region } from '../core/types';

export interface VerifyResult {
  pass: boolean;
  failure?: FailureKind;
  expected: string;
  read: string;
  confidence: number;
  similarity: number;
  minContrast?: number;
  box?: Region;
  message: string;
}

export interface ReadResult {
  text: string;
  lines: { text: string; confidence: number; box: Region }[];
  durationMs: number;
}

/** One loader for the CLI and the MCP tools: regular files only, a size limit, strict base64. */
export function loadImage(source: { path?: string; base64?: string }): Uint8Array {
  if (source.path && source.base64) throw new Error('RenderCheck: give either an image path or base64 image data, not both');
  if (!source.path && !source.base64) throw new Error('RenderCheck: provide an image file path or base64 image data');
  const r = source.base64 ? loadBase64(source.base64) : loadFile(source.path as string);
  if (r.kind === 'bytes') return r.bytes;
  if (r.kind === 'too_large') throw new Error(`RenderCheck: the image is larger than the ${MAX_FILE_BYTES / (1024 * 1024)} MiB limit`);
  if (/ENOENT/.test(r.message) && source.path) throw new Error(`RenderCheck: Image not found: ${source.path}`);
  throw new Error(`RenderCheck: ${r.message}`);
}

export async function runVerify(image: Uint8Array, expected: string, options: AssertionOptions = {}): Promise<VerifyResult> {
  const r = await verifyText({ image, expected, options });
  return {
    pass: r.pass,
    ...(r.failure ? { failure: r.failure } : {}),
    expected: r.expected,
    read: r.read,
    confidence: r.confidence,
    similarity: Math.round(r.similarity * 100) / 100,
    ...(r.minContrast !== undefined ? { minContrast: Math.round(r.minContrast * 100) / 100 } : {}),
    ...(r.box ? { box: r.box } : {}),
    message: r.message,
  };
}

export async function runRead(image: Uint8Array, options: AssertionOptions = {}): Promise<ReadResult> {
  validateOptions(options);
  const ocr = await recognize(image, { region: options.region, lang: options.lang, langPath: options.langPath });
  return {
    text: ocr.text.trim(),
    lines: ocr.lines.map((l) => ({
      text: l.text.trim(),
      confidence: Math.round(l.confidence),
      box: { x: l.bbox.x0, y: l.bbox.y0, width: l.bbox.x1 - l.bbox.x0, height: l.bbox.y1 - l.bbox.y0 },
    })),
    durationMs: ocr.metrics.durationMs,
  };
}

export { evaluateOcr };
