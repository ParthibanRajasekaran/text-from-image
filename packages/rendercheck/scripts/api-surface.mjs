#!/usr/bin/env node
/**
 * Lists the public surface of the package as sorted text lines and compares it with api.baseline.json.
 * Covers: the package.json exports map and bins, every exported name of every entry point (values
 * and types, with interface members and function parameter names), the CLI commands and options,
 * the MCP tool names and their input properties, and the JSON Schema properties and required lists.
 *
 *   node scripts/api-surface.mjs           compare with the baseline, exit 1 on any difference
 *   node scripts/api-surface.mjs --write   rewrite the baseline (a deliberate, reviewed act)
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const BASELINE = 'api.baseline.json';

function entryPoints(pkg) {
  const entries = {};
  for (const [key, value] of Object.entries(pkg.exports)) {
    const types = typeof value === 'object' ? value.types : undefined;
    if (types) entries[key] = types.replace(/^\.\/dist\//, 'src/').replace(/\.d\.ts$/, '.ts');
  }
  return entries;
}

function symbolLines(entries) {
  const options = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, strict: true, skipLibCheck: true, noEmit: true };
  const files = [...new Set(Object.values(entries))].map((f) => join(root, f));
  const program = ts.createProgram(files, options);
  const checker = program.getTypeChecker();
  const out = {};
  for (const [key, file] of Object.entries(entries)) {
    const source = program.getSourceFile(join(root, file));
    const moduleSymbol = checker.getSymbolAtLocation(source);
    const lines = [];
    for (const exported of checker.getExportsOfModule(moduleSymbol)) {
      const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
      const kind = [symbol.flags & ts.SymbolFlags.Value ? 'value' : '', symbol.flags & ts.SymbolFlags.Type ? 'type' : ''].filter(Boolean).join('+') || 'other';
      lines.push(`${kind} ${exported.name}`);
      const decl = symbol.declarations?.[0];
      if (!decl) continue;
      const signatures = symbol.flags & ts.SymbolFlags.Value ? checker.getTypeOfSymbolAtLocation(symbol, decl).getCallSignatures() : [];
      for (const sig of signatures) {
        lines.push(`${exported.name}(${sig.parameters.map((p) => p.name + (p.declarations?.[0]?.questionToken || p.declarations?.[0]?.initializer ? '?' : '')).join(', ')})`);
      }
      if (symbol.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias)) {
        const type = checker.getDeclaredTypeOfSymbol(symbol);
        // A closed list of strings (FailureKind, Outcome, ...) is pinned member by member.
        if (type.isUnion() && type.types.every((t) => t.isStringLiteral())) {
          for (const member of type.types) lines.push(`${exported.name} = ${JSON.stringify(member.value)}`);
          continue;
        }
        // Other unions expose the members of `String` (well-known symbols carry unstable ids).
        if (!(type.flags & ts.TypeFlags.Object) && !type.isIntersection()) continue;
        for (const prop of type.getProperties()) {
          if (prop.name.startsWith('__@')) continue;
          lines.push(`${exported.name}.${prop.name}${prop.flags & ts.SymbolFlags.Optional ? '?' : ''}`);
        }
      }
    }
    out[`entry ${key} (${file})`] = [...new Set(lines)].sort();
  }
  return out;
}

function schemaLines(schema) {
  const lines = [];
  const walk = (node, path) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${path}[${i}]`));
    if (node.type !== undefined) lines.push(`${path} type ${JSON.stringify(node.type)}`);
    if (node.const !== undefined) lines.push(`${path} const ${JSON.stringify(node.const)}`);
    if (node.enum) lines.push(`${path} enum ${JSON.stringify([...node.enum].sort())}`);
    if (node.$ref) lines.push(`${path} ref ${node.$ref}`);
    for (const r of node.required ?? []) lines.push(`${path} required ${r}`);
    for (const [k, v] of Object.entries(node.properties ?? {})) walk(v, `${path}.${k}`);
    for (const [k, v] of Object.entries(node.$defs ?? {})) walk(v, `#/$defs/${k}`);
    if (node.items) walk(node.items, `${path}[]`);
    for (const k of ['anyOf', 'oneOf', 'allOf']) if (node[k]) walk(node[k], `${path}.${k}`);
  };
  walk(schema, '#');
  return lines;
}

export function collectSurface() {
  const pkg = JSON.parse(read('package.json'));
  const surface = {
    'package exports': Object.keys(pkg.exports).sort(),
    'package bin': Object.keys(pkg.bin).sort(),
    ...symbolLines(entryPoints(pkg)),
  };
  const cli = read('src/cli/index.ts');
  surface['cli commands'] = [...new Set([...cli.matchAll(/cmd === '([a-z-]+)'/g)].map((m) => m[1]))].sort();
  surface['cli options'] = [...read('src/cli/args.ts').matchAll(/^\s+'?([a-z-]+)'?: \{ type/gm)].map((m) => m[1]).sort();
  const warningList = /const WARNING_ORDER = \[([^\]]*)\]/.exec(read('src/provenance/assess.ts'));
  surface['provenance warning codes'] = [...(warningList?.[1] ?? '').matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
  surface['mcp tools'] = [...read('src/mcp/server.ts').matchAll(/registerTool\(\s*'([a-z_]+)'/g)].map((m) => m[1]).sort();
  const tools = JSON.parse(read('__tests__/mcp-schemas.snapshot.json'));
  for (const [tool, schema] of Object.entries(tools)) {
    surface[`mcp input ${tool}`] = schemaLines(schema).sort();
  }
  for (const f of readdirSync(join(root, 'schemas')).filter((n) => n.endsWith('.json')).sort()) {
    surface[`schema ${f}`] = [...new Set(schemaLines(JSON.parse(read(`schemas/${f}`))))].sort();
  }
  return surface;
}

export function compareSurface(current, baseline) {
  const problems = [];
  for (const key of new Set([...Object.keys(baseline), ...Object.keys(current)])) {
    const before = new Set(baseline[key] ?? []);
    const after = new Set(current[key] ?? []);
    for (const line of before) if (!after.has(line)) problems.push(`removed or changed: [${key}] ${line}`);
    for (const line of after) if (!before.has(line)) problems.push(`added, not in baseline: [${key}] ${line}`);
  }
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const current = collectSurface();
  if (process.argv.includes('--write')) {
    writeFileSync(join(root, BASELINE), JSON.stringify(current, null, 2) + '\n');
    process.stdout.write(`Wrote ${BASELINE}\n`);
  } else {
    const problems = compareSurface(current, JSON.parse(read(BASELINE)));
    if (problems.length) {
      process.stderr.write(problems.join('\n') + '\n');
      process.stderr.write('\nThe public surface differs from api.baseline.json. Additions: run "node scripts/api-surface.mjs --write". Removals or changes are breaking: see STABILITY.md.\n');
      process.exit(1);
    }
    process.stdout.write('Public surface matches api.baseline.json.\n');
  }
}
