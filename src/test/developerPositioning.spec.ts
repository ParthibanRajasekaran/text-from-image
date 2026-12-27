import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

// Surfaces a visitor, a search result or a directory reads first. The legal pages and the tool
// pages themselves are not listed: they must keep describing the tool for as long as it runs.
const SURFACES = ['README.md', 'index.html', 'public/llms.txt', 'src/structuredData.tsx', 'components/home/HomepageMinimalPremium.tsx', 'pages/About.tsx'];
const PHRASES = [/free browser tool/i, /free image-to-text/i, /image-to-text tool/i, /private browser OCR/i];

describe('developer tool positioning', () => {
  for (const file of SURFACES) {
    it(`${file} presents RenderCheck as a developer tool`, () => {
      const text = read(file);
      for (const phrase of PHRASES) expect(text).not.toMatch(phrase);
    });
  }
});
