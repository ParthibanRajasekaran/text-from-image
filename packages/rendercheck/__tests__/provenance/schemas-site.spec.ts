/**
 * Task 5.2 of the add-report-schemas change: the site serves each schema at the path of its `$id`
 * with the same bytes as the package file, and `llms.txt` and the CHANGELOG name the schemas.
 * Titles follow `provenance-report-schemas: <Scenario name>`.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PACKAGE_ROOT, REPO_ROOT, SCHEMA_DIR, SCHEMA_FILES, SCHEMA_NAMES, SITE_SCHEMA_DIR, loadSchema } from './helpers/schemas';

describe('site copy', () => {
  it('provenance-report-schemas: Site copy equals package copy', () => {
    expect(fs.readdirSync(SITE_SCHEMA_DIR).sort()).toEqual(fs.readdirSync(SCHEMA_DIR).sort());
    for (const name of SCHEMA_NAMES) {
      const file = SCHEMA_FILES[name];
      const site = fs.readFileSync(path.join(SITE_SCHEMA_DIR, file));
      const pkg = fs.readFileSync(path.join(SCHEMA_DIR, file));
      expect(site.equals(pkg), `${file} is byte-equal`).toBe(true);
      // the $id resolves to the path the site serves it at: public/<path of the $id>
      const url = new URL(loadSchema(name).$id);
      expect(url.pathname).toBe(`/schemas/${file}`);
      expect(fs.existsSync(path.join(REPO_ROOT, 'public', url.pathname)), url.pathname).toBe(true);
    }
    // one byte of difference is seen
    const pkg = fs.readFileSync(path.join(SCHEMA_DIR, SCHEMA_FILES.report));
    const off = Buffer.from(pkg);
    off[off.length - 2] = off[off.length - 2] ^ 1;
    expect(off.equals(pkg)).toBe(false);
  });

  it('provenance-report-schemas: llms.txt names the schemas', () => {
    const llms = fs.readFileSync(path.join(REPO_ROOT, 'public', 'llms.txt'), 'utf8');
    expect(llms).toContain('https://getrendercheck.com/schemas/');
    for (const file of Object.values(SCHEMA_FILES)) expect(llms, file).toContain(file);
    expect(llms).toContain('STABILITY.md');
  });

  it('the CHANGELOG records the schemas and the policy in their v0.9.0 release', () => {
    const changelog = fs.readFileSync(path.join(PACKAGE_ROOT, 'CHANGELOG.md'), 'utf8');
    const release = changelog.split(/^## \[/m).find((s) => s.startsWith('0.9.0]'));
    expect(release, 'v0.9.0 release notes').toBeDefined();
    expect(release).toContain('JSON Schema');
    expect(release).toContain('STABILITY.md');
    for (const file of Object.values(SCHEMA_FILES)) expect(release, file).toContain(file);
  });
});
