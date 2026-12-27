/**
 * Colour helpers for the token tests. Tokens are written as `H S% L%` triplets inside `:root` and
 * `.dark` blocks of index.css and used as `hsl(var(--token))`, so the tests read the stylesheet and
 * compute WCAG contrast from it instead of keeping a second copy of the values.
 */
export type Rgb = [number, number, number];
export type Tokens = Record<string, string>;

/** The declarations of the first block whose selector is exactly `selector`, comments removed. */
function blockOf(css: string, selector: string): string {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const re = new RegExp(`(?:^|\\n)\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`, 'g');
  const m = re.exec(clean);
  if (!m) return '';
  let depth = 1;
  let i = m.index + m[0].length;
  const start = i;
  while (i < clean.length && depth > 0) {
    if (clean[i] === '{') depth++;
    if (clean[i] === '}') depth--;
    i++;
  }
  return clean.slice(start, i - 1);
}

function declarations(block: string): Tokens {
  const out: Tokens = {};
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

/** Token values for both themes. The dark theme inherits whatever `.dark` does not redefine. */
export function themeTokens(css: string): { light: Tokens; dark: Tokens } {
  const light = declarations(blockOf(css, ':root'));
  const dark = { ...light, ...declarations(blockOf(css, '.dark')) };
  return { light, dark };
}

function resolve(tokens: Tokens, name: string, depth = 0): string {
  const raw = tokens[name];
  if (raw === undefined) throw new Error(`Token ${name} is not defined`);
  const ref = /^var\((--[\w-]+)\)$/.exec(raw);
  if (ref && depth < 8) return resolve(tokens, ref[1], depth + 1);
  return raw;
}

export function hslToRgb(h: number, s: number, l: number): Rgb {
  const sat = s / 100;
  const lig = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

/** `H S% L%` to RGB in 0..1. */
export function tokenColour(tokens: Tokens, name: string): Rgb {
  const m = /^(-?[\d.]+)\s+([\d.]+)%\s+([\d.]+)%$/.exec(resolve(tokens, name));
  if (!m) throw new Error(`Token ${name} is not an "H S% L%" triplet: ${tokens[name]}`);
  return hslToRgb(Number(m[1]), Number(m[2]), Number(m[3]));
}

export function mix(fg: Rgb, bg: Rgb, alpha: number): Rgb {
  return fg.map((v, i) => v * alpha + bg[i] * (1 - alpha)) as Rgb;
}

function luminance(c: Rgb): number {
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** A documented pair. `tint` means the background is the text colour at that alpha over `over` (StatusBadge uses 10% in light and 15% in dark). */
export interface Pair {
  name: string;
  fg: string;
  bg: string;
  min: number;
  tint?: { alpha: number | { light: number; dark: number }; over: string };
}

export interface PairResult {
  theme: 'light' | 'dark';
  name: string;
  ratio: number;
  min: number;
}

export function checkPairs(css: string, pairs: Pair[]): PairResult[] {
  const { light, dark } = themeTokens(css);
  return (['light', 'dark'] as const).flatMap((theme) => {
    const t = theme === 'light' ? light : dark;
    return pairs.map((p) => {
      const fg = tokenColour(t, p.fg);
      const alpha = p.tint ? (typeof p.tint.alpha === 'number' ? p.tint.alpha : p.tint.alpha[theme]) : 0;
      const bg = p.tint ? mix(fg, tokenColour(t, p.tint.over), alpha) : tokenColour(t, p.bg);
      return { theme, name: p.name, ratio: contrastRatio(fg, bg), min: p.min };
    });
  });
}
