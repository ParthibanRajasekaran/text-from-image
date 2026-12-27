/**
 * The focus ring uses the signal colour (decision of the redesign) and stays clearly visible in both
 * themes: at least 3 to 1 (WCAG 1.4.11) against the page, the card surface and the code block.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { checkPairs, type Pair } from './contrast';

const css = fs.readFileSync(path.join(__dirname, '..', '..', 'index.css'), 'utf8');
const strip = css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('focus ring', () => {
  it('is drawn in the signal colour, and in the lighter code verdict colour inside a code block', () => {
    expect(strip).toMatch(/\*:focus-visible\s*\{\s*outline:\s*2px solid hsl\(var\(--signal\)\)/);
    expect(strip).toMatch(/\[data-code-block\][^{]*:focus-visible\s*\{\s*outline-color:\s*hsl\(var\(--code-verdict\)\)/);
  });

  const page: Pair[] = [
    { name: 'ring on page background', fg: '--signal', bg: '--bg', min: 3 },
    { name: 'ring on card surface', fg: '--signal', bg: '--surface', min: 3 },
    { name: 'ring on a muted fill', fg: '--signal', bg: '--muted', min: 3 },
  ];
  const code: Pair[] = [{ name: 'ring on code background', fg: '--code-verdict', bg: '--code-bg', min: 3 }];

  it('has at least 3 to 1 on the page and cards in light and dark', () => {
    const failures = checkPairs(css, page).filter((r) => r.ratio < r.min);
    expect(failures).toEqual([]);
  });

  it('has at least 3 to 1 on the code background in light and dark', () => {
    expect(checkPairs(css, code).filter((r) => r.ratio < r.min)).toEqual([]);
  });

  it('shows why the code block needs its own ring colour: the page signal is too dark on it in the light theme', () => {
    const plain = checkPairs(css, [{ name: 'page ring on code background', fg: '--signal', bg: '--code-bg', min: 3 }]);
    expect(plain.some((r) => r.ratio < r.min)).toBe(true);
  });

  it('notices a ring that is too faint', () => {
    const faint = ':root {\n --bg: 0 0% 100%;\n --faint: 0 0% 90%;\n}\n.dark {\n --bg: 0 0% 4%;\n --faint: 0 0% 8%;\n}\n';
    expect(checkPairs(faint, [{ name: 'faint', fg: '--faint', bg: '--bg', min: 3 }]).some((r) => r.ratio < r.min)).toBe(true);
  });
});
