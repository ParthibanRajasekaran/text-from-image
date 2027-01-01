import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ES module without types
import { collectSurface, compareSurface } from '../scripts/api-surface.mjs';

const root = join(__dirname, '..');
const baseline = JSON.parse(readFileSync(join(root, 'api.baseline.json'), 'utf8')) as Record<string, string[]>;

describe('change-safety-gates: public surface baseline', () => {
  it('change-safety-gates: Baseline matches', () => {
    expect(compareSurface(collectSurface(), baseline)).toEqual([]);
  });

  it('change-safety-gates: Export removed', () => {
    const current = structuredClone(baseline);
    const key = Object.keys(current).find((k) => k.startsWith('entry . '))!;
    current[key] = current[key].filter((l) => l !== 'value verifyText');
    const problems = compareSurface(current, baseline);
    expect(problems).toEqual([`removed or changed: [${key}] value verifyText`]);
  });

  it('change-safety-gates: Export added without baseline', () => {
    const current = structuredClone(baseline);
    current['cli options'] = [...current['cli options'], 'telemetry'];
    expect(compareSurface(current, baseline)).toEqual(['added, not in baseline: [cli options] telemetry']);
  });

  it('change-safety-gates: Schema field dropped', () => {
    const current = structuredClone(baseline);
    const key = Object.keys(current).find((k) => k.startsWith('schema provenance-report'))!;
    const line = current[key].find((l) => l.includes(' required '))!;
    current[key] = current[key].filter((l) => l !== line);
    expect(compareSurface(current, baseline)).toEqual([`removed or changed: [${key}] ${line}`]);
  });

  it('pins the documented surface: four MCP tools, the provenance command and the entry points', () => {
    expect(baseline['mcp tools']).toEqual(['check_provenance', 'compare_provenance', 'read_text', 'verify_text']);
    expect(baseline['cli commands']).toEqual(expect.arrayContaining(['provenance', 'read', 'mcp', 'init']));
    expect(baseline['package exports']).toEqual(expect.arrayContaining(['.', './playwright', './cypress', './provenance']));
    const prov = baseline[Object.keys(baseline).find((k) => k.startsWith('entry ./provenance'))!];
    expect(prov.some((l) => l.startsWith('value '))).toBe(true);
  });
});
