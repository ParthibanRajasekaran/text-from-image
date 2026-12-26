/** Tasks 3.1 and 3.2 of the add-provenance-diff change: the folder walker, on real directory trees. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { listImages, pairFolders, MAX_FOLDER_FILES, MAX_FOLDER_DEPTH } from '../../src/cli/folder';

let base: string;
beforeAll(() => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-folder-'));
});
afterAll(() => {
  fs.rmSync(base, { recursive: true, force: true });
});

const isRoot = process.getuid?.() === 0;
let n = 0;

/** A fresh root directory holding the given relative files (empty content). */
function tree(files: string[]): string {
  const root = path.join(base, `t${n++}`);
  fs.mkdirSync(root, { recursive: true });
  for (const f of files) {
    const full = path.join(root, f);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, '');
  }
  return root;
}

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  expect(r.ok).toBe(true);
  return r as Extract<T, { ok: true }>;
}

describe('folder walker: pairing', () => {
  it('provenance-cli: Matching names', () => {
    const r = ok(pairFolders(tree(['a/one.png', 'b.jpg']), tree(['a/one.png', 'b.jpg'])));
    expect(r.pairs).toEqual(['a/one.png', 'b.jpg']);
    expect(r.only_in_original).toEqual([]);
    expect(r.only_in_processed).toEqual([]);
  });

  it('provenance-cli: Unpaired files', () => {
    const r = ok(pairFolders(tree(['only.png']), tree(['other.png'])));
    expect(r.pairs).toEqual([]);
    expect(r.only_in_original).toEqual(['only.png']);
    expect(r.only_in_processed).toEqual(['other.png']);
  });

  it('provenance-cli: Format changed by the pipeline', () => {
    const r = ok(pairFolders(tree(['photo.png']), tree(['photo.jpg'])));
    expect(r.pairs).toEqual([]);
    expect(r.only_in_original).toEqual(['photo.png']);
    expect(r.only_in_processed).toEqual(['photo.jpg']);
  });

  it('provenance-cli: Symbolic link', () => {
    const outside = tree(['secret/inside.png']);
    const root = tree(['real.png']);
    fs.symlinkSync(path.join(outside, 'secret', 'inside.png'), path.join(root, 'link.png'));
    fs.symlinkSync(path.join(outside, 'secret'), path.join(root, 'linkdir'));
    fs.symlinkSync(path.join(root, 'missing.png'), path.join(root, 'dangling.png'));
    const r = ok(listImages(root));
    expect(r.files).toEqual(['real.png']);
    expect(r.skipped).toBe(3);
  });

  it('never follows a symbolic link loop', () => {
    const root = tree(['sub/a.png']);
    fs.symlinkSync(root, path.join(root, 'sub', 'loop'));
    fs.symlinkSync('.', path.join(root, 'self'));
    const r = ok(listImages(root));
    expect(r.files).toEqual(['sub/a.png']);
    expect(r.skipped).toBe(2);
  });

  it('provenance-cli: Other file types', () => {
    const r = ok(listImages(tree(['notes.txt', 'a.gif', 'b.png.bak', 'png', 'x.png'])));
    expect(r.files).toEqual(['x.png']);
    expect(r.skipped).toBe(4);
  });

  it('matches extensions ignoring case', () => {
    const r = ok(listImages(tree(['A.PNG', 'b.JpG', 'c.JPEG', 'd.Png'])));
    expect(r.files).toEqual(['A.PNG', 'b.JpG', 'c.JPEG', 'd.Png']);
    expect(r.skipped).toBe(0);
  });

  it('pairs by exact relative path, so a case difference is unpaired', () => {
    const r = ok(pairFolders(tree(['A.png']), tree(['a.png'])));
    expect(r.pairs).toEqual([]);
    expect(r.only_in_original).toEqual(['A.png']);
    expect(r.only_in_processed).toEqual(['a.png']);
  });

  it('treats a file named only by its extension as having no extension', () => {
    const r = ok(listImages(tree(['.png', '.jpg', 'x.png'])));
    expect(r.files).toEqual(['x.png']);
    expect(r.skipped).toBe(2);
  });

  it('does not count a directory with an image extension as an image or a skip', () => {
    const r = ok(listImages(tree(['dir.png/inner.jpg'])));
    expect(r.files).toEqual(['dir.png/inner.jpg']);
    expect(r.skipped).toBe(0);
  });

  it('orders by UTF-16 code unit, not by locale', () => {
    const names = ['b.png', 'Z.png', 'a.png', 'é.png', 'z/a.png', 'a/z.png', '\u{1F600}.png', 'Ａ.png'];
    const r = ok(listImages(tree(names)));
    expect(r.files).toEqual([...names].sort());
    expect(r.files[0]).toBe('Z.png');
    // A surrogate pair (U+1F600) sorts before U+FF21 by code unit, unlike by code point.
    expect(r.files.indexOf('\u{1F600}.png')).toBeLessThan(r.files.indexOf('Ａ.png'));
  });

  it('lists pairs and unpaired files in ascending order and is repeatable', () => {
    const a = tree(['z.png', 'a/b.png', 'a.png', 'only-a.jpg']);
    const b = tree(['a.png', 'a/b.png', 'z.png', 'only-b.jpg', 'a/only-b.png']);
    const r1 = ok(pairFolders(a, b));
    expect(ok(pairFolders(a, b))).toEqual(r1);
    expect(r1.pairs).toEqual(['a.png', 'a/b.png', 'z.png']);
    expect(r1.only_in_original).toEqual(['only-a.jpg']);
    expect(r1.only_in_processed).toEqual(['a/only-b.png', 'only-b.jpg']);
  });

  it('counts skipped entries on both sides', () => {
    const r = ok(pairFolders(tree(['x.png', 'n.txt']), tree(['x.png', 'm.txt', 'o.gif'])));
    expect(r.skipped).toBe(3);
  });

  it('returns empty lists for empty directories', () => {
    const r = ok(pairFolders(tree([]), tree([])));
    expect(r).toMatchObject({ pairs: [], only_in_original: [], only_in_processed: [], skipped: 0 });
  });

  it.skipIf(isRoot)('lists an image file without reading it, even when it is unreadable', () => {
    const root = tree(['a.png']);
    fs.chmodSync(path.join(root, 'a.png'), 0);
    expect(ok(listImages(root)).files).toEqual(['a.png']);
  });

  it('reports a missing directory and names the side', () => {
    const r = pairFolders(path.join(base, 'nope'), tree([]));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.kind).toBe('unreadable');
      expect(r.message).toMatch(/original/);
    }
  });

  it('reports a file given where a directory is expected', () => {
    const f = tree(['a.png']);
    expect(listImages(path.join(f, 'a.png')).ok).toBe(false);
  });

  it.skipIf(isRoot)('reports an unreadable subdirectory', () => {
    const root = tree(['ok.png', 'locked/in.png']);
    const locked = path.join(root, 'locked');
    fs.chmodSync(locked, 0);
    try {
      const r = listImages(root);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.kind).toBe('unreadable');
        expect(r.message).toContain('locked');
      }
    } finally {
      fs.chmodSync(locked, 0o755);
    }
  });

  it.skipIf(isRoot)('sanitises a hostile directory name in an error message', () => {
    const root = tree([]);
    const odd = path.join(root, 'bad‮name');
    fs.mkdirSync(odd);
    fs.chmodSync(odd, 0);
    try {
      const r = listImages(root);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.message).not.toContain('‮');
        expect(r.message).toContain('bad�name');
      }
    } finally {
      fs.chmodSync(odd, 0o755);
    }
  });
});

describe('folder walker: limits', () => {
  /** A tree of `count` empty image files spread over 50 subdirectories. */
  function many(count: number): string {
    const root = path.join(base, `many${n++}`);
    fs.mkdirSync(root);
    for (let i = 0; i < count; i++) {
      const dir = path.join(root, `d${i % 50}`);
      if (i < 50) fs.mkdirSync(dir);
      fs.closeSync(fs.openSync(path.join(dir, `f${i}.png`), 'w'));
    }
    return root;
  }

  /** A tree with `levels` nested subdirectories named `d`, and one image at the bottom. */
  function deep(levels: number, withFile = true): string {
    const root = path.join(base, `deep${n++}`);
    const bottom = path.join(root, ...Array.from({ length: levels }, () => 'd'));
    fs.mkdirSync(bottom, { recursive: true });
    if (withFile) fs.writeFileSync(path.join(bottom, 'x.png'), '');
    return root;
  }

  it('states the limits', () => {
    expect(MAX_FOLDER_FILES).toBe(10_000);
    expect(MAX_FOLDER_DEPTH).toBe(32);
  });

  it('provenance-cli: Exactly at the file limit', () => {
    const root = many(10_000);
    const heapBefore = process.memoryUsage().heapUsed;
    const t = Date.now();
    const r = ok(listImages(root));
    const ms = Date.now() - t;
    const growth = process.memoryUsage().heapUsed - heapBefore;
    expect(r.files).toHaveLength(10_000);
    expect(ms).toBeLessThan(2000);
    expect(growth).toBeLessThan(64 * 1024 * 1024);
    const t2 = Date.now();
    expect(ok(pairFolders(root, root)).pairs).toHaveLength(10_000);
    expect(Date.now() - t2).toBeLessThan(3000);
  }, 60_000);

  it('provenance-cli: Over the file limit', () => {
    const root = many(10_001);
    const r = listImages(root);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.kind).toBe('file_limit');
      expect(r.message).toMatch(/10,000 image files/);
    }
    const p = pairFolders(tree(['a.png']), root);
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.message).toMatch(/processed/);
    const q = pairFolders(root, tree(['a.png']));
    expect(q.ok).toBe(false);
    if (!q.ok) expect(q.message).toMatch(/original/);
  }, 60_000);

  it('counts only image files toward the file limit', () => {
    const root = many(10_000);
    for (let i = 0; i < 20; i++) fs.writeFileSync(path.join(root, `n${i}.txt`), '');
    const r = ok(listImages(root));
    expect(r.files).toHaveLength(10_000);
    expect(r.skipped).toBe(20);
  }, 60_000);

  it('allows 32 levels of subdirectories', () => {
    const r = ok(listImages(deep(32)));
    expect(r.files).toEqual([`${'d/'.repeat(32)}x.png`]);
  });

  it('provenance-cli: Too deep', () => {
    const r = listImages(deep(33));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.kind).toBe('depth_limit');
      expect(r.message).toMatch(/32 levels/);
    }
  });

  it('checks the processed side too, and names it', () => {
    const p = pairFolders(tree(['a.png']), deep(33));
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.message).toMatch(/processed/);
  });

  it('stops on a very deep tree without walking all of it', () => {
    const root = deep(200, false);
    const t = Date.now();
    const r = listImages(root);
    expect(r.ok).toBe(false);
    expect(Date.now() - t).toBeLessThan(1000);
  });
});
