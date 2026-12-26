/**
 * Finds the modules a TypeScript source file imports, and decides which of them src/provenance may
 * not use. This is a text scan, not a parser: it is a guard against accidents, backed by the
 * runtime network stub, not a proof.
 */

/** Modules that reach the network or start other processes. */
export const FORBIDDEN_MODULES = ['net', 'http', 'https', 'http2', 'dns', 'tls', 'dgram', 'child_process', 'worker_threads'];

/** The only files that may use the file system: the loader and the folder walker. */
function fsAllowed(file: string): boolean {
  const p = file.replace(/\\/g, '/');
  return p === 'load.ts' || p.endsWith('src/provenance/load.ts') || p.endsWith('src/cli/folder.ts');
}

function moduleName(spec: string): string {
  if (spec.startsWith('.') || spec.startsWith('/')) return spec;
  const bare = spec.replace(/^node:/, '');
  return bare.startsWith('@') ? bare : bare.split('/')[0];
}

/** Every module named in an import, export-from, dynamic import with a plain string, or require. */
export function findImports(source: string): string[] {
  const found: string[] = [];
  const patterns = [
    /\b(?:import|export)\b[^'"`;()]*?\bfrom\s*['"]([^'"]+)['"]/g, // import a from 'x', export * from 'x', import type ...
    /\bimport\s*['"]([^'"]+)['"]/g, // import 'x'
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g, // import('x')
    /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g, // require('x')
  ];
  for (const re of patterns) for (const m of source.matchAll(re)) found.push(moduleName(m[1]));
  return found;
}

/** What is wrong with this file's imports, or an empty list. `file` is its path from the package root, or `load.ts` alone for the file in src/provenance. */
export function importViolations(file: string, source: string): string[] {
  const out = new Set<string>();
  for (const mod of findImports(source)) {
    if (FORBIDDEN_MODULES.includes(mod)) out.add(mod);
    if (mod === 'fs' && !fsAllowed(file)) out.add('fs');
  }
  // import(name) or require(`node:${name}`): the module cannot be checked, so it is not allowed.
  if (/\b(?:import|require)\s*\(\s*(?!['"])[^)\s]/.test(source)) out.add('dynamic-import-with-computed-name');
  return [...out];
}
