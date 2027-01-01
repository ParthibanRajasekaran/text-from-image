/** Scenarios of change-safety-gates: the words this tool writes never claim what OCR cannot know. */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';
import { bannedIn } from './provenance/helpers/wording';

let confidence = 96;
vi.mock('../src/core/ocr', () => ({
  recognize: async () => {
    const w = (text: string, c: number, x0: number) => ({ text, confidence: c, bbox: { x0, y0: 0, x1: x0 + 50, y1: 20 } });
    const words = [w('Total:', confidence, 0), w('$14.00', confidence, 60)];
    return { text: 'Total: $14.00', words, lines: [{ text: 'Total: $14.00', confidence, bbox: { x0: 0, y0: 0, x1: 110, y1: 20 } }], metrics: { durationMs: 0 } };
  },
  shutdown: async () => undefined,
}));

const root = path.join(__dirname, '..');
const SOURCE_DIRS = ['src/core', 'src/cli', 'src/mcp', 'src/playwright', 'src/cypress', 'src/provenance'];
/** Text that may contain a banned word, with the reason. Empty on purpose. */
const ALLOWED: Record<string, string> = {};

/** Every string and template text in a TypeScript source, with its line. */
export function literalsIn(file: string, source: string): { file: string; line: number; text: string }[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.ES2022, true);
  const out: { file: string; line: number; text: string }[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
      out.push({ file, line: sf.getLineAndCharacterOfPosition(n.getStart()).line + 1, text: n.text });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(rel);
    return /\.tsx?$/.test(e.name) && !/\.d\.ts$/.test(e.name) ? [rel] : [];
  });
}

describe('change-safety-gates: wording on the core path', () => {
  it('change-safety-gates: Banned word in source text', () => {
    const sample = "const a = 'the image is authentic'; const b = `${x} was verified`; const c = 'Total: $14.00'; // not AI";
    const found = literalsIn('x.ts', sample).filter((l) => bannedIn(l.text).length);
    expect(found.map((l) => bannedIn(l.text))).toEqual([['authentic'], ['verified']]);
    expect(literalsIn('x.ts', "const ok = 'Expected to find text but OCR read it'").filter((l) => bannedIn(l.text).length)).toEqual([]);
  });

  it('change-safety-gates: Source text is honest', () => {
    const hits = SOURCE_DIRS.flatMap(sourceFiles).flatMap((f) =>
      literalsIn(f, fs.readFileSync(path.join(root, f), 'utf8'))
        .filter((l) => bannedIn(l.text).length && !(`${l.file}:${l.text}` in ALLOWED))
        .map((l) => `${l.file}:${l.line} [${bannedIn(l.text).join(', ')}] ${l.text.slice(0, 80)}`),
    );
    expect(hits).toEqual([]);
  });

  it('change-safety-gates: Failure messages are honest', async () => {
    const { verifyText } = await import('../src/core/verify');
    const image = fs.readFileSync(path.join(__dirname, 'fixtures', 'total-usd.png'));
    const cases = [
      { kind: 'NOT_FOUND', input: { expected: 'Order shipped', options: {} }, conf: 96 },
      { kind: 'LOW_CONFIDENCE', input: { expected: 'Total: $14.00', options: { minConfidence: 90 } }, conf: 30 },
      { kind: 'INSUFFICIENT_CONTRAST', input: { expected: 'Total: $14.00', options: { minContrastRatio: 21 } }, conf: 96 },
      { kind: 'DOM_MISMATCH', input: { expected: 'Total: $14.00', options: {}, domText: 'Total: €14.00' }, conf: 96 },
    ] as const;
    for (const c of cases) {
      confidence = c.conf;
      const report = await verifyText({ image, ...c.input } as never);
      expect(report.failure, c.kind).toBe(c.kind);
      expect(report.message.length, c.kind).toBeGreaterThan(10);
      expect(bannedIn(report.message), `${c.kind}: ${report.message}`).toEqual([]);
    }
  });

  it('change-safety-gates: Failure kinds are a closed list', () => {
    const types = fs.readFileSync(path.join(root, 'src/core/types.ts'), 'utf8');
    const block = /export type FailureKind =([^;]*);/.exec(types)![1];
    expect([...block.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1])).toEqual(['NOT_FOUND', 'LOW_CONFIDENCE', 'INSUFFICIENT_CONTRAST', 'DOM_MISMATCH']);
  });
});
