/**
 * Scenarios of site-design-system "Colour tokens meet contrast". The pairs below are the documented
 * text and background pairs of the site; the ratios are computed from index.css in both themes.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { checkPairs, contrastRatio, tokenColour, themeTokens, type Pair } from './contrast';

const css = fs.readFileSync(path.join(__dirname, '..', '..', 'index.css'), 'utf8');

const AA = 4.5;
const LARGE = 3;

/** Text colour token, the background token it sits on, and the threshold. */
const PAIRS: Pair[] = [
  { name: 'text on background', fg: '--text', bg: '--bg', min: AA },
  { name: 'text on surface', fg: '--text', bg: '--surface', min: AA },
  { name: 'muted-foreground on background', fg: '--muted-foreground', bg: '--bg', min: AA },
  { name: 'muted-foreground on surface', fg: '--muted-foreground', bg: '--surface', min: AA },
  { name: 'muted-foreground on muted', fg: '--muted-foreground', bg: '--muted', min: AA },
  { name: 'text-muted on background', fg: '--text-muted', bg: '--bg', min: AA },
  { name: 'text-muted on surface', fg: '--text-muted', bg: '--surface', min: AA },
  { name: 'primary-foreground on primary', fg: '--primary-foreground', bg: '--primary', min: AA },
  { name: 'accent-foreground on accent', fg: '--accent-foreground', bg: '--accent', min: AA },
  { name: 'signal on background', fg: '--signal', bg: '--bg', min: AA },
  { name: 'signal on surface', fg: '--signal', bg: '--surface', min: AA },
  { name: 'signal on its tint (verdict chip)', fg: '--signal', bg: '--bg', min: AA, tint: { alpha: 0.1, over: '--surface' } },
  { name: 'signal-foreground on signal', fg: '--signal-foreground', bg: '--signal', min: AA },
  { name: 'destructive text on background', fg: '--destructive-text', bg: '--bg', min: AA },
  { name: 'destructive text on surface', fg: '--destructive-text', bg: '--surface', min: AA },
  { name: 'live status text on background', fg: '--status-live', bg: '--bg', min: AA },
  { name: 'live status text on its tint', fg: '--status-live', bg: '--bg', min: AA, tint: { alpha: { light: 0.1, dark: 0.15 }, over: '--bg' } },
  { name: 'beta status text on its tint', fg: '--status-beta', bg: '--bg', min: AA, tint: { alpha: { light: 0.1, dark: 0.15 }, over: '--bg' } },
  { name: 'planned status text on its tint', fg: '--status-planned', bg: '--bg', min: AA, tint: { alpha: { light: 0.1, dark: 0.15 }, over: '--bg' } },
  { name: 'pending status text on background', fg: '--status-evidence-pending-text', bg: '--bg', min: AA },
  { name: 'pending status text on its tint', fg: '--status-evidence-pending-text', bg: '--bg', min: AA, tint: { alpha: { light: 0.1, dark: 0.15 }, over: '--bg' } },
  { name: 'code text on code background', fg: '--code-text', bg: '--code-bg', min: AA },
  { name: 'code comment on code background', fg: '--code-comment', bg: '--code-bg', min: AA },
  { name: 'code prompt on code background', fg: '--code-prompt', bg: '--code-bg', min: AA },
  { name: 'code verdict on code background', fg: '--code-verdict', bg: '--code-bg', min: AA },
  { name: 'code good tone on code background', fg: '--code-good', bg: '--code-bg', min: AA },
  { name: 'code bad tone on code background', fg: '--code-bad', bg: '--code-bg', min: AA },
  { name: 'code change tone on code background', fg: '--code-change', bg: '--code-bg', min: AA },
  { name: 'code flag on code background', fg: '--code-flag', bg: '--code-bg', min: AA },
  // Large text (display and h1 are at least 24px) only needs 3:1; the ink on the background has far more.
  { name: 'text on background, large', fg: '--text', bg: '--bg', min: LARGE },
];

const failing = (results: ReturnType<typeof checkPairs>) => results.filter((r) => r.ratio < r.min).map((r) => `${r.theme}: ${r.name} ${r.ratio.toFixed(2)} < ${r.min}`);

describe('colour token contrast', () => {
  it('site-design-system: Token pairs meet contrast', () => {
    const results = checkPairs(css, PAIRS);
    expect(results.length).toBe(PAIRS.length * 2);
    expect(failing(results)).toEqual([]);
  });

  it('site-design-system: Pending text colour is dark enough', () => {
    const { light, dark } = themeTokens(css);
    // The text variant exists and is darker than the fill colour the badge background uses.
    expect(light['--status-evidence-pending-text']).toBeTruthy();
    for (const [name, t] of [['light', light], ['dark', dark]] as const) {
      const text = tokenColour(t, '--status-evidence-pending-text');
      const bg = tokenColour(t, '--bg');
      expect(contrastRatio(text, bg), `${name} pending text on background`).toBeGreaterThanOrEqual(AA);
    }
    // The fill colour itself would fail as text on the light theme, which is why the variant exists.
    expect(contrastRatio(tokenColour(light, '--status-evidence-pending'), tokenColour(light, '--bg'))).toBeLessThan(AA);
  });

  it('notices a planted low-contrast pair', () => {
    const planted = css.replace(/(--muted-foreground:\s*)240 2% 36%/, '$1240 2% 60%');
    expect(planted).not.toBe(css);
    expect(failing(checkPairs(planted, PAIRS)).length).toBeGreaterThan(0);
  });

  it('keeps the calibrated muted-foreground values', () => {
    const { light, dark } = themeTokens(css);
    expect(light['--muted-foreground']).toBe('240 2% 36%');
    expect(dark['--muted-foreground']).toBe('240 2% 62%');
  });
});
