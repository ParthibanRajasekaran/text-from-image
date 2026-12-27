/**
 * Task 4.2 of the add-report-schemas change: the schema files are part of the package. They are in
 * the tarball file list and the release check, reachable by import path from a package unpacked in a
 * clean folder, carry the identifiers they must, and exist for every report version the code emits.
 * Titles follow `provenance-report-schemas: <Scenario name>`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { REPORT_VERSION } from '../../src/provenance';
import { PACKAGE_ROOT, REPO_ROOT, SCHEMA_DIR, SCHEMA_FILES, SCHEMA_NAMES, loadSchema, tarballFiles } from './helpers/schemas';
import { comparisonSamples, folderSamples, reportSamples } from './helpers/schema-fixtures';

const pkg = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8'));
const workflow = fs.readFileSync(path.join(REPO_ROOT, '.github', 'workflows', 'release-rendercheck.yml'), 'utf8');
const subpath = (file: string) => `./schemas/${file}`;
const BASES = ['provenance-report', 'provenance-comparison', 'provenance-folder-comparison'];

/** The report version each shape emits, read from real output. */
const emitted = (name: (typeof SCHEMA_NAMES)[number]): number => {
  const samples = name === 'report' ? reportSamples() : name === 'comparison' ? comparisonSamples() : folderSamples();
  const versions = new Set(samples.map((s) => s.value.report_version));
  expect(versions.size, `${name} emits one version`).toBe(1);
  return [...versions][0] as number;
};

beforeAll(() => void [reportSamples(), comparisonSamples(), folderSamples()], 120_000);

const tmp: string[] = [];
afterAll(() => tmp.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe('schemas are part of the package', () => {
  it('provenance-report-schemas: Schema files ship', () => {
    const list = tarballFiles();
    for (const file of Object.values(SCHEMA_FILES)) {
      expect(list, file).toContain(`schemas/${file}`);
      // the release job checks the same names before it publishes
      expect(workflow, `release check names schemas/${file}`).toContain(`schemas/${file}`);
    }
    expect(list).toContain('STABILITY.md');
    expect(workflow).toContain('STABILITY.md');
    expect(pkg.files).toEqual(expect.arrayContaining(['schemas', 'STABILITY.md']));
  });

  it('provenance-report-schemas: Schema identifiers', () => {
    const ids = new Set<string>();
    for (const name of SCHEMA_NAMES) {
      const schema = loadSchema(name);
      expect(schema.$schema, name).toBe('https://json-schema.org/draft/2020-12/schema');
      expect(schema.$id, name).toBe(`https://getrendercheck.com/schemas/${SCHEMA_FILES[name]}`);
      expect(new URL(schema.$id).hostname).toBe('getrendercheck.com');
      expect(typeof schema.title).toBe('string');
      expect(schema.title.length).toBeGreaterThan(10);
      expect(schema.properties.report_version.const, name).toBe(emitted(name));
      ids.add(schema.$id);
    }
    expect(ids.size).toBe(3);
    expect(loadSchema('report').properties.report_version.const).toBe(REPORT_VERSION);
  });

  it('provenance-report-schemas: Schemas are reachable by import path', () => {
    // 1. the exports map names each file
    for (const file of Object.values(SCHEMA_FILES)) {
      expect(pkg.exports[subpath(file)], file).toBe(subpath(file));
      expect(fs.existsSync(path.join(PACKAGE_ROOT, subpath(file))), file).toBe(true);
    }
    // 2. a package unpacked from the tarball into a clean folder resolves and loads each one
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-schema-install-'));
    tmp.push(dir);
    const packed = spawnSync('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', dir], { cwd: PACKAGE_ROOT, encoding: 'utf8', timeout: 180_000 });
    expect(packed.status, packed.stderr).toBe(0);
    const tarball = path.join(dir, JSON.parse(packed.stdout)[0].filename);
    const target = path.join(dir, 'node_modules', '@rendercheck', 'sdk');
    fs.mkdirSync(target, { recursive: true });
    const untar = spawnSync('tar', ['-xzf', tarball, '-C', target, '--strip-components=1']);
    expect(untar.status).toBe(0);
    for (const file of Object.values(SCHEMA_FILES)) {
      const spec = `@rendercheck/sdk/schemas/${file}`;
      const viaRequire = spawnSync(process.execPath, ['-e', `const s=require('${spec}');process.stdout.write(s.$id)`], { cwd: dir, encoding: 'utf8' });
      expect(viaRequire.stdout, `require ${spec}: ${viaRequire.stderr}`).toBe(`https://getrendercheck.com/schemas/${file}`);
      const viaImport = spawnSync(process.execPath, ['--input-type=module', '-e', `const m=await import('${spec}',{with:{type:'json'}});process.stdout.write(m.default.$id)`], { cwd: dir, encoding: 'utf8' });
      expect(viaImport.stdout, `import ${spec}: ${viaImport.stderr}`).toBe(`https://getrendercheck.com/schemas/${file}`);
    }
  }, 240_000);

  it('provenance-report-schemas: Version has a schema file', () => {
    const files = fs.readdirSync(SCHEMA_DIR);
    expect(files.every((f) => /^[a-z-]+\.v\d+\.schema\.json$/.test(f)), files.join(', ')).toBe(true);
    SCHEMA_NAMES.forEach((name, i) => {
      const base = BASES[i];
      expect(SCHEMA_FILES[name].startsWith(`${base}.v`)).toBe(true);
      const version = emitted(name);
      expect(files, `${base} for report_version ${version}`).toContain(`${base}.v${version}.schema.json`);
      // earlier versions stay: the numbers present run without a gap from 1 to the emitted one
      const present = files.filter((f) => f.startsWith(`${base}.v`)).map((f) => Number(/\.v(\d+)\./.exec(f)![1])).sort((a, b) => a - b);
      expect(present).toEqual(Array.from({ length: version }, (_, k) => k + 1));
    });
    // the check fails when the code moves to a version that has no file
    expect(files).not.toContain(`${BASES[0]}.v${REPORT_VERSION + 1}.schema.json`);
  });
});
