/**
 * The folder walker for `provenance diff`. It lists image files under a directory and pairs two
 * directories by exact relative path. It never reads file contents, never follows symbolic links
 * and never goes outside the directory it was given. This and `src/provenance/load.ts` are the
 * only files in the provenance code that may use the file system.
 */
import fs from 'node:fs';
import path from 'node:path';
import { sanitiseName } from '../provenance/report';

export const MAX_FOLDER_FILES = 10_000;
export const MAX_FOLDER_DEPTH = 32;

export type FolderFailureKind = 'file_limit' | 'depth_limit' | 'unreadable';
export type FolderFailure = { ok: false; kind: FolderFailureKind; message: string };

export type ListResult = { ok: true; files: string[]; skipped: number } | FolderFailure;

export interface PairResult {
  ok: true;
  /** Relative paths present on both sides, ascending by UTF-16 code unit. */
  pairs: string[];
  only_in_original: string[];
  only_in_processed: string[];
  /** Entries that were not image files (including symbolic links), both sides together. */
  skipped: number;
}

/** A name needs at least one character before the dot: a file called `.png` has no extension. */
const IMAGE_EXT = /[^/]\.(?:png|jpe?g)$/i;

function codeUnitOrder(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Lists the regular image files under `root` as relative paths with `/` separators, ascending by
 * UTF-16 code unit. Stops at once when a limit is passed or a directory cannot be read.
 * `skipped` counts every entry that is not a directory and not an image file.
 */
export function listImages(root: string): ListResult {
  const files: string[] = [];
  let skipped = 0;
  // Directories still to read, with their relative path and depth (0 for the root).
  const stack: { abs: string; rel: string; depth: number }[] = [{ abs: root, rel: '', depth: 0 }];
  while (stack.length > 0) {
    const { abs, rel, depth } = stack.pop()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(abs, { withFileTypes: true });
    } catch (e) {
      const code = (e as { code?: string }).code ?? 'error';
      const where = rel === '' ? 'the directory' : `"${sanitiseName(rel)}"`;
      return { ok: false, kind: 'unreadable', message: `cannot read ${where} (${code})` };
    }
    for (const entry of entries) {
      const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
      // A Dirent describes the entry itself, so a symbolic link is never a file or a directory here.
      if (entry.isDirectory()) {
        if (depth + 1 > MAX_FOLDER_DEPTH) {
          return {
            ok: false,
            kind: 'depth_limit',
            message: `more than ${MAX_FOLDER_DEPTH} levels of subdirectories (limit ${MAX_FOLDER_DEPTH} levels)`,
          };
        }
        stack.push({ abs: path.join(abs, entry.name), rel: relPath, depth: depth + 1 });
      } else if (entry.isFile() && IMAGE_EXT.test(entry.name)) {
        if (files.length === MAX_FOLDER_FILES) {
          return {
            ok: false,
            kind: 'file_limit',
            message: `more than ${MAX_FOLDER_FILES.toLocaleString('en-US')} image files (limit ${MAX_FOLDER_FILES.toLocaleString('en-US')} image files)`,
          };
        }
        files.push(relPath);
      } else {
        skipped++;
      }
    }
  }
  files.sort(codeUnitOrder);
  return { ok: true, files, skipped };
}

/** Lists both directories (checking every limit first), then pairs them by exact relative path. */
export function pairFolders(original: string, processed: string): PairResult | FolderFailure {
  const a = listImages(original);
  if (!a.ok) return { ...a, message: `original directory: ${a.message}` };
  const b = listImages(processed);
  if (!b.ok) return { ...b, message: `processed directory: ${b.message}` };
  const inProcessed = new Set(b.files);
  const inOriginal = new Set(a.files);
  return {
    ok: true,
    pairs: a.files.filter((f) => inProcessed.has(f)),
    only_in_original: a.files.filter((f) => !inProcessed.has(f)),
    only_in_processed: b.files.filter((f) => !inOriginal.has(f)),
    skipped: a.skipped + b.skipped,
  };
}

/** True when `p` names a directory (following a symbolic link). Any error, such as a missing path, gives false. */
export function isDirectory(p: string): boolean {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}
