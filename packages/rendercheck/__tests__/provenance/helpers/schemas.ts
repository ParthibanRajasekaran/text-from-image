/**
 * Helpers for the report schema tests: load a published schema, validate a value against it with
 * Ajv (draft 2020-12), and walk a value next to its schema to find keys the schema does not declare.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import Ajv2020, { type ErrorObject, type ValidateFunction } from 'ajv/dist/2020';

export const PACKAGE_ROOT = path.join(__dirname, '..', '..', '..');
export const REPO_ROOT = path.join(PACKAGE_ROOT, '..', '..');
export const SCHEMA_DIR = path.join(PACKAGE_ROOT, 'schemas');
export const SITE_SCHEMA_DIR = path.join(REPO_ROOT, 'public', 'schemas');

/** The three published schemas, by short name, with the file each lives in. */
export const SCHEMA_FILES = {
  report: 'provenance-report.v1.schema.json',
  comparison: 'provenance-comparison.v1.schema.json',
  folder: 'provenance-folder-comparison.v1.schema.json',
} as const;
export type SchemaName = keyof typeof SCHEMA_FILES;
export const SCHEMA_NAMES = Object.keys(SCHEMA_FILES) as SchemaName[];

export type Json = any;

export const readSchemaText = (name: SchemaName): string => fs.readFileSync(path.join(SCHEMA_DIR, SCHEMA_FILES[name]), 'utf8');
export const loadSchema = (name: SchemaName): Json => JSON.parse(readSchemaText(name));

/** A fresh Ajv in strict mode, so a misspelt keyword in a schema fails loudly. */
export const compile = (schema: Json): ValidateFunction => new Ajv2020({ strict: true, allErrors: true }).compile(schema);

export interface Verdict {
  ok: boolean;
  errors: ErrorObject[];
}

/** Validates `value` against a schema object. */
const compiled = new Map<string, ValidateFunction>();
export function validateWith(schema: Json, value: unknown): Verdict {
  const key = JSON.stringify(schema);
  let fn = compiled.get(key);
  if (!fn) compiled.set(key, (fn = compile(schema)));
  const ok = fn(value) === true;
  return { ok, errors: fn.errors ?? [] };
}

/** Validates `value` against a published schema. */
export const validate = (name: SchemaName, value: unknown): Verdict => validateWith(loadSchema(name), value);

/** A readable one-line reason for a failed validation, for assertion messages. */
export const explain = (v: Verdict): string => v.errors.map((e) => `${e.instancePath || '/'} ${e.message}`).join('; ');

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function resolve(schema: Json, root: Json): Json {
  if (schema && typeof schema.$ref === 'string') {
    const target = schema.$ref.replace(/^#\//, '').split('/').reduce((node: Json, key: string) => node?.[key], root);
    if (!target) throw new Error(`unresolved $ref ${schema.$ref}`);
    return resolve(target, root);
  }
  return schema;
}

/**
 * Walks `value` next to `schema`. Returns the dotted paths of keys the schema does not declare
 * (`undeclared`) and the paths of declared properties that this value has (`seen`). Array items are
 * written `name[]`, so `signals[].claim_kind` names the key in every signal.
 */
export function walkKeys(value: unknown, schema: Json, root: Json = schema, at = ''): { undeclared: string[]; seen: Set<string> } {
  const undeclared: string[] = [];
  const seen = new Set<string>();
  const s = resolve(schema, root);
  if (Array.isArray(value)) {
    if (s?.items) {
      for (const item of value) {
        const sub = walkKeys(item, s.items, root, `${at}[]`);
        undeclared.push(...sub.undeclared);
        sub.seen.forEach((p) => seen.add(p));
      }
    }
  } else if (isObject(value)) {
    const props: Record<string, Json> = s?.properties ?? {};
    for (const [key, v] of Object.entries(value)) {
      const here = at ? `${at}.${key}` : key;
      if (!(key in props)) {
        undeclared.push(here);
        continue;
      }
      seen.add(here);
      const sub = walkKeys(v, props[key], root, here);
      undeclared.push(...sub.undeclared);
      sub.seen.forEach((p) => seen.add(p));
    }
  }
  return { undeclared, seen };
}

/** Every property a schema declares, as the same dotted paths `walkKeys` reports. */
export function declaredPaths(schema: Json, root: Json = schema, at = ''): string[] {
  const s = resolve(schema, root);
  const out: string[] = [];
  if (s?.items) out.push(...declaredPaths(s.items, root, `${at}[]`));
  for (const [key, sub] of Object.entries<Json>(s?.properties ?? {})) {
    const here = at ? `${at}.${key}` : key;
    out.push(here, ...declaredPaths(sub, root, here));
  }
  return out;
}

/** Every property name declared anywhere in a schema, at any depth (including $defs). */
export function allPropertyNames(schema: Json): string[] {
  const names: string[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(visit);
    else if (isObject(node)) {
      if (isObject(node.properties)) names.push(...Object.keys(node.properties));
      Object.values(node).forEach(visit);
    }
  };
  visit(schema);
  return [...new Set(names)];
}

/** The required keys a schema object lists, at the level of the object given. */
export const requiredOf = (schema: Json, root: Json = schema): string[] => [...(resolve(schema, root).required ?? [])];

/** Paths of keys that the schema lists as required (unconditionally) but the value lacks, at any depth. */
export function missingRequired(value: unknown, schema: Json, root: Json = schema, at = ''): string[] {
  const s = resolve(schema, root);
  const out: string[] = [];
  if (Array.isArray(value)) {
    if (s?.items) value.forEach((item) => out.push(...missingRequired(item, s.items, root, `${at}[]`)));
  } else if (isObject(value)) {
    for (const key of s?.required ?? []) if (!(key in value)) out.push(at ? `${at}.${key}` : key);
    for (const [key, v] of Object.entries(value)) {
      const sub = s?.properties?.[key];
      if (sub) out.push(...missingRequired(v, sub, root, at ? `${at}.${key}` : key));
    }
  }
  return out;
}

/** The enum values (or the single const) of one property at a path such as `signals[].type`. */
export function enumAt(schema: Json, dotted: string): unknown[] {
  let node = resolve(schema, schema);
  for (const part of dotted.split('.')) {
    const arr = part.endsWith('[]');
    const key = arr ? part.slice(0, -2) : part;
    node = resolve(node.properties?.[key], schema);
    if (!node) throw new Error(`no property ${dotted}`);
    if (arr) node = resolve(node.items, schema);
  }
  return node.enum ?? (node.const !== undefined ? [node.const] : []);
}

/** The literal members of an exported string-union type in a source file, read from its text. */
export function unionMembers(sourceFile: string, typeName: string): string[] {
  const text = fs.readFileSync(sourceFile, 'utf8');
  const m = new RegExp(`export type ${typeName}\\s*=\\s*([^;]+);`).exec(text);
  if (!m) throw new Error(`type ${typeName} not found in ${sourceFile}`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

let packed: string[] | undefined;
/** The files `npm pack` would put in the tarball, from a dry run in the package folder. */
export function tarballFiles(): string[] {
  if (packed) return packed;
  const r = spawnSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: PACKAGE_ROOT, encoding: 'utf8', timeout: 120_000 });
  if (r.status !== 0) throw new Error(`npm pack --dry-run failed: ${r.stderr}`);
  return (packed = (JSON.parse(r.stdout)[0].files as Array<{ path: string }>).map((f) => f.path));
}

/** A deep copy that a test may change freely. */
export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
