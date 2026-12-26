/** Task 1.2 of the add-provenance-diff change: the comparison module exists, is exported, and stays pure. */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as provenance from '../../src/provenance';
import { compareReports } from '../../src/provenance/compare';
import { findImports, importViolations } from './helpers/imports';

const srcDir = path.join(__dirname, '..', '..', 'src');
const compareSource = fs.readFileSync(path.join(srcDir, 'provenance', 'compare.ts'), 'utf8');

describe('comparison module: setup', () => {
  it('is exported from the provenance entry', () => {
    expect(provenance.compareReports).toBe(compareReports);
    expect(typeof provenance.compareReports).toBe('function');
  });

  it('imports only ./report', () => {
    expect([...new Set(findImports(compareSource))]).toEqual(['./report']);
  });

  it('has no import violation, and no file system or network module', () => {
    expect(importViolations('compare.ts', compareSource)).toEqual([]);
    expect(findImports(compareSource).some((m) => ['fs', 'path', 'os'].includes(m))).toBe(false);
  });

  it('is not imported from src/core', () => {
    const files = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const full = path.join(dir, e.name);
        return e.isDirectory() ? files(full) : /\.ts$/.test(e.name) ? [full] : [];
      });
    for (const f of files(path.join(srcDir, 'core'))) {
      expect(findImports(fs.readFileSync(f, 'utf8')).filter((m) => /provenance/.test(m))).toEqual([]);
    }
  });
});
