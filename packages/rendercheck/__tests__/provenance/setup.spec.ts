/**
 * Task 1.2 of the add-ai-image-provenance change: the module exists, carries the spec's numeric
 * limits in one place, is built and exported on its own, and costs core users nothing.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as limits from '../../src/provenance/limits';

const pkgRoot = path.join(__dirname, '..', '..');
const pkg = JSON.parse(fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf8'));
const MIB = 1024 * 1024;

function sourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx|mts|cts)$/.test(e.name) ? [full] : [];
  });
}

describe('provenance limits', () => {
  it('holds every number from the Documented limits requirement', () => {
    expect(limits.MAX_FILE_BYTES).toBe(64 * MIB);
    expect(limits.MAX_TEXT_VALUE_BYTES).toBe(1 * MIB);
    expect(limits.MAX_XMP_PACKET_BYTES).toBe(1 * MIB);
    expect(limits.MAX_MANIFEST_BYTES).toBe(1 * MIB);
    expect(limits.MAX_CHUNKS).toBe(10_000);
    expect(limits.MAX_BOX_DEPTH).toBe(16);
    expect(limits.MAX_DATA_DEPTH).toBe(32);
    expect(limits.MAX_UNTRUSTED_VALUE_CHARS).toBe(512);
    expect(limits.MAX_UNTRUSTED_TOTAL_CHARS).toBe(4096);
    expect(limits.MAX_INFLATED_TOTAL_BYTES).toBe(32 * MIB);
    expect(limits.MAX_UNREADABLE_LISTED).toBe(100);
  });

  it('derives the base64 length limit from the file size limit', () => {
    expect(limits.MAX_BASE64_CHARS).toBe(Math.ceil(limits.MAX_FILE_BYTES / 3) * 4);
    expect(limits.MAX_BASE64_CHARS).toBe(89_478_488);
    expect(limits.MAX_BASE64_CHARS % 4).toBe(0);
  });
});

describe('provenance build entry and export', () => {
  it('has its own tsup entry', () => {
    const tsup = fs.readFileSync(path.join(pkgRoot, 'tsup.config.ts'), 'utf8');
    expect(tsup).toMatch(/'provenance\/index':\s*'src\/provenance\/index\.ts'/);
  });

  it('has an export with types, import and require, like the other entries', () => {
    const entry = pkg.exports['./provenance'];
    expect(entry).toEqual({
      types: './dist/provenance/index.d.ts',
      import: './dist/provenance/index.mjs',
      require: './dist/provenance/index.js',
    });
  });

  // Needs a build. CI builds before running unit tests; a plain local `npm test` may not have.
  const built = fs.existsSync(path.join(pkgRoot, 'dist', 'provenance', 'index.js'));
  it.skipIf(!built)('emits the built files and resolves through require and import', async () => {
    for (const f of ['index.js', 'index.mjs', 'index.d.ts']) {
      expect(fs.existsSync(path.join(pkgRoot, 'dist', 'provenance', f))).toBe(true);
    }
    const viaRequire = createRequire(__filename)(path.join(pkgRoot, 'dist', 'provenance', 'index.js'));
    expect(viaRequire.MAX_FILE_BYTES).toBe(64 * MIB);
    const viaImport = await import(path.join(pkgRoot, 'dist', 'provenance', 'index.mjs'));
    expect(viaImport.MAX_FILE_BYTES).toBe(64 * MIB);
  });
});

describe('provenance stays out of the other entries', () => {
  it('is not imported by core, Playwright or Cypress sources', () => {
    const offenders: string[] = [];
    for (const dir of ['core', 'playwright', 'cypress']) {
      for (const file of sourceFiles(path.join(pkgRoot, 'src', dir))) {
        const text = fs.readFileSync(file, 'utf8');
        if (/from\s+['"][^'"]*provenance[^'"]*['"]|import\(\s*['"][^'"]*provenance|require\(\s*['"][^'"]*provenance/.test(text)) {
          offenders.push(path.relative(pkgRoot, file));
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe('provenance adds no runtime dependency', () => {
  it('has exactly the four runtime dependencies the package had before this change', () => {
    expect(Object.keys(pkg.dependencies).sort()).toEqual(['@tesseract.js-data/eng', 'jpeg-js', 'pngjs', 'tesseract.js']);
  });
});
