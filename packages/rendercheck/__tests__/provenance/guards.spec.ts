/**
 * Task 1.3 of the add-ai-image-provenance change: the guard that keeps src/provenance offline.
 * Only load.ts may touch the file system, and nothing may import a network or process module,
 * statically or dynamically, with or without the `node:` prefix.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { findImports, importViolations } from './helpers/imports';

const srcDir = path.join(__dirname, '..', '..', 'src', 'provenance');

function files(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? files(full) : /\.(ts|mts|cts)$/.test(e.name) ? [full] : [];
  });
}

describe('import allow-list: how imports are found', () => {
  it('finds static, type-only, dynamic and require forms', () => {
    const src = `
      import http from 'node:http';
      import { request } from "https";
      import type net from 'net';
      export * from 'node:dns';
      const a = await import('tls');
      const b = require('node:child_process');
      import x from './limits';
    `;
    expect(findImports(src).sort()).toEqual(['./limits', 'child_process', 'dns', 'http', 'https', 'net', 'tls']);
  });

  it('reduces subpaths and prefixes to the module name', () => {
    expect(findImports(`import fsp from 'node:fs/promises';`)).toEqual(['fs']);
    expect(findImports(`import z from 'zlib/foo';`)).toEqual(['zlib']);
  });
});

describe('import allow-list: what counts as a violation', () => {
  const forbidden = ['net', 'http', 'https', 'http2', 'dns', 'tls', 'dgram', 'child_process', 'worker_threads'];

  it.each(forbidden)('flags %s in static, prefixed and dynamic form', (mod) => {
    expect(importViolations('x.ts', `import a from '${mod}';`)).toEqual([mod]);
    expect(importViolations('x.ts', `import a from 'node:${mod}';`)).toEqual([mod]);
    expect(importViolations('x.ts', `const a = await import('${mod}');`)).toEqual([mod]);
    expect(importViolations('x.ts', `const a = require('node:${mod}');`)).toEqual([mod]);
  });

  it('allows fs only in load.ts', () => {
    expect(importViolations('src/provenance/load.ts', `import fs from 'node:fs';`)).toEqual([]);
    expect(importViolations('src/provenance/c2pa.ts', `import fs from 'node:fs';`)).toEqual(['fs']);
    expect(importViolations('src/provenance/c2pa.ts', `import fsp from 'node:fs/promises';`)).toEqual(['fs']);
  });

  it('allows fs only in load.ts and src/cli/folder.ts', () => {
    expect(importViolations('src/cli/folder.ts', `import fs from 'node:fs';`)).toEqual([]);
    expect(importViolations('src/cli/args.ts', `import fs from 'node:fs';`)).toEqual(['fs']);
    expect(importViolations('src/provenance/compare.ts', `import fs from 'node:fs';`)).toEqual(['fs']);
    expect(importViolations('src/provenance/folder.ts', `import fs from 'node:fs';`)).toEqual(['fs']);
    expect(importViolations('src/cli/load.ts', `import fs from 'node:fs';`)).toEqual(['fs']);
    expect(importViolations('src/cli/folder.ts', `import http from 'node:http';`)).toEqual(['http']);
  });

  it('allows zlib and relative imports', () => {
    expect(importViolations('x.ts', `import z from 'node:zlib'; import l from './limits';`)).toEqual([]);
  });

  it('flags a dynamic import or require whose module name is not a plain string', () => {
    expect(importViolations('x.ts', 'const m = await import(name);')).toEqual(['dynamic-import-with-computed-name']);
    expect(importViolations('x.ts', 'const m = require(`node:${name}`);')).toEqual(['dynamic-import-with-computed-name']);
  });
});

describe('import allow-list: the folder walker', () => {
  it('has no violation in src/cli/folder.ts', () => {
    const file = path.join(__dirname, '..', '..', 'src', 'cli', 'folder.ts');
    expect(importViolations('src/cli/folder.ts', fs.readFileSync(file, 'utf8'))).toEqual([]);
  });
});

describe('import allow-list: the diff command', () => {
  it('has no violation in src/cli/diff.ts and flags fs, net and http there', () => {
    const file = path.join(__dirname, '..', '..', 'src', 'cli', 'diff.ts');
    expect(importViolations('src/cli/diff.ts', fs.readFileSync(file, 'utf8'))).toEqual([]);
    expect(importViolations('src/cli/diff.ts', "import fs from 'node:fs';")).toEqual(['fs']);
    expect(importViolations('src/cli/diff.ts', "import net from 'node:net';")).toEqual(['net']);
    expect(importViolations('src/cli/diff.ts', "import http from 'node:http';")).toEqual(['http']);
  });
});

describe('import allow-list: the real module', () => {
  it('has no violation in any file under src/provenance', () => {
    const found = files(srcDir).flatMap((f) => importViolations(path.relative(srcDir, f).replace(/\\/g, '/'), fs.readFileSync(f, 'utf8')).map((v) => `${path.relative(srcDir, f)}: ${v}`));
    expect(found).toEqual([]);
  });
});
