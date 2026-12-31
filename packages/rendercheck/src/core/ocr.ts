/**
 * Local OCR for Node: Tesseract.js (WebAssembly) with the English language data that ships in
 * the `@tesseract.js-data/eng` dependency. Nothing is downloaded and nothing leaves the
 * machine: the language data is read from node_modules, the engine from `tesseract.js-core`,
 * and Tesseract's own cache is switched off so it writes nothing to disk.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { Worker } from 'tesseract.js';
import { decodeImage } from './image';
import { intersectRegion } from './validate';
import type { OCRLine, OCRResult, OCRWord, Region } from './types';

// `__filename` exists in CommonJS, in Vitest, and in the ESM build (tsup `shims` injects it).
const nodeRequire = createRequire(__filename);

/** Directory with `eng.traineddata.gz`. */
export function defaultLangPath(): string {
  const pkg = nodeRequire.resolve('@tesseract.js-data/eng/package.json');
  return path.join(path.dirname(pkg), '4.0.0_best_int');
}

export interface RecognizeOptions {
  region?: Region;
  lang?: string;
  langPath?: string;
}

interface RawBox {
  text: string;
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

const copy = (b: RawBox): OCRWord => ({
  text: b.text.trim(),
  confidence: b.confidence,
  bbox: { x0: b.bbox.x0, y0: b.bbox.y0, x1: b.bbox.x1, y1: b.bbox.y1 },
});

// One engine per (language, data directory), reused between assertions: starting Tesseract takes
// about a second, recognising a screenshot takes a fraction of that.
const IDLE_MS = 3000;
const engines = new Map<string, { worker: Promise<Worker>; timer?: ReturnType<typeof setTimeout>; busy: number }>();

function engineFor(lang: string, langPath: string) {
  const key = `${lang}|${langPath}`;
  let e = engines.get(key);
  if (!e) {
    const worker = import('tesseract.js').then(({ createWorker }) =>
      createWorker(lang, 1, {
        langPath,
        gzip: true,
        cacheMethod: 'none', // do not write traineddata files into the project directory
        // The default handler rethrows on a later tick, which no try/catch can reach and which ends the
        // process. The pending call is rejected by the worker itself, so there is nothing to throw here.
        errorHandler: () => undefined,
      })
    );
    e = { worker, busy: 0 };
    engines.set(key, e);
    worker.catch(() => engines.delete(key));
  }
  return { key, entry: e };
}

async function release(key: string) {
  const e = engines.get(key);
  if (!e) return;
  e.busy -= 1;
  if (e.busy > 0) return;
  // Stop the worker thread soon after the last use, so a test run can exit on its own.
  clearTimeout(e.timer);
  e.timer = setTimeout(() => {
    if (engines.get(key) === e && e.busy === 0) {
      engines.delete(key);
      void e.worker.then((w) => w.terminate()).catch(() => undefined);
    }
  }, IDLE_MS);
  e.timer.unref?.();
}

/** Stop every OCR engine now (they also stop by themselves a few seconds after last use). */
export async function shutdown(): Promise<void> {
  const all = [...engines.values()];
  engines.clear();
  await Promise.all(all.map((e) => e.worker.then((w) => w.terminate()).catch(() => undefined)));
}

/** Throws a clear error when the language data for `lang` is not in `langPath`. */
function requireLanguageData(lang: string, langPath: string) {
  for (const l of lang.split('+')) {
    const found = ['.traineddata.gz', '.traineddata'].some((ext) => fs.existsSync(path.join(langPath, l + ext)));
    if (!found) {
      throw new Error(`RenderCheck: no language data for "${l}" in ${langPath}. Download ${l}.traineddata.gz and set langPath to its folder.`);
    }
  }
}

/** Decodes the image first, so a corrupt or unsupported file is an error here and not a crash in the engine. */
function inspectImage(image: Uint8Array) {
  if (!image || image.length === 0) throw new Error('RenderCheck: the image is empty');
  try {
    const d = decodeImage(image);
    return { width: d.width, height: d.height };
  } catch (e) {
    const m = (e as Error).message;
    if (/^RenderCheck:/.test(m)) throw e; // unsupported format, too many pixels: already a clear message
    throw new Error('RenderCheck: the image is damaged or truncated and cannot be read');
  }
}

/** Run OCR on a PNG/JPEG buffer. Word and line boxes are in full-image pixels, also with `region`. */
export async function recognize(image: Uint8Array, options: RecognizeOptions = {}): Promise<OCRResult> {
  const lang = options.lang ?? 'eng';
  const langPath = options.langPath ?? defaultLangPath();
  const size = inspectImage(image);
  const rectangle = options.region ? intersectRegion(options.region, size.width, size.height) : undefined;
  requireLanguageData(lang, langPath);
  const { key, entry } = engineFor(lang, langPath);
  clearTimeout(entry.timer);
  entry.busy += 1;
  try {
    const worker = await entry.worker;
    const t0 = performance.now();
    const { data } = await worker.recognize(Buffer.from(image), rectangle ? { rectangle } : {});
    const durationMs = Math.round(performance.now() - t0);
    const words = ((data as unknown as { words?: RawBox[] }).words ?? []).map(copy).filter((w) => w.text);
    const lines = ((data as unknown as { lines?: RawBox[] }).lines ?? []).map(copy).filter((l) => l.text) as OCRLine[];
    return { text: data.text, words, lines, metrics: { durationMs } };
  } finally {
    await release(key);
  }
}
