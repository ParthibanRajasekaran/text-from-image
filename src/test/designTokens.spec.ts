/**
 * Scenarios of site-design-system (type scale, radii, motion) and site-quality (unused fonts), read
 * from the files themselves: index.css, tailwind.config.js, the shared components and index.tsx.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import config from '../../tailwind.config.js';

const root = path.join(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const css = stripComments(read('index.css'));
const theme = (config as unknown as { theme: { extend: Record<string, any> } }).theme.extend;

/** Components every page shares. New shared components join this list when they are added. */
const SHARED_COMPONENTS = ['components/ui/CodeBlock.tsx', 'components/ui/PageHero.tsx', 'components/ui/Card.tsx', 'components/ui/RouteFallback.tsx'];

const px = (v: string) => (v.endsWith('rem') ? parseFloat(v) * 16 : parseFloat(v));

describe('type scale', () => {
  const EXPECTED: Record<string, { size: number; line: number; weight: string; tracking?: string }> = {
    display: { size: 56, line: 60, weight: '600', tracking: '-0.03em' },
    h1: { size: 40, line: 44, weight: '600', tracking: '-0.03em' },
    h2: { size: 28, line: 34, weight: '600', tracking: '-0.02em' },
    h3: { size: 20, line: 28, weight: '600' },
    body: { size: 16, line: 26, weight: '400' },
    small: { size: 14, line: 22, weight: '400' },
    eyebrow: { size: 12, line: 16, weight: '500', tracking: '0.08em' },
    code: { size: 13, line: 24, weight: '400' },
  };

  it('site-design-system: Type scale defined', () => {
    const scale = theme.fontSize as Record<string, [string, Record<string, string>]>;
    expect(Object.keys(scale)).toEqual(expect.arrayContaining(Object.keys(EXPECTED)));
    for (const [name, want] of Object.entries(EXPECTED)) {
      const [size, opts] = scale[name];
      expect(px(size), `${name} size`).toBe(want.size);
      expect(px(opts.lineHeight), `${name} line height`).toBe(want.line);
      expect(opts.fontWeight, `${name} weight`).toBe(want.weight);
      if (want.tracking) expect(opts.letterSpacing, `${name} tracking`).toBe(want.tracking);
    }
  });

  it('defines the spacing scale, container and section gap', () => {
    const spacing = theme.spacing as Record<string, string>;
    expect(spacing['section']).toBe('var(--space-section)');
    expect(css).toMatch(/--space-section:\s*64px/);
    expect(css).toMatch(/--space-section:\s*96px/); // desktop value inside a min-width media query
    expect(theme.maxWidth.container).toBe('1120px');
    expect(theme.maxWidth.prose).toBe('68ch');
  });

  it('removes the global section margin so spacing comes from one place', () => {
    expect(css).not.toMatch(/(^|\n)\s*section\s*\{[^}]*margin/);
  });
});

describe('radii', () => {
  const ALLOWED = new Set(['rounded-control', 'rounded-card', 'rounded-full']);
  /** The radius classes a source uses, including responsive and state variants. */
  const radiusClasses = (src: string) => [...src.matchAll(/(?:^|[\s"'`:])((?:[\w-]+:)*)(rounded(?:-[a-z]{1,2})?(?:-[\w[\]./]+)?)(?=[\s"'`]|$)/g)].map((m) => m[2]);

  it('site-design-system: Radii limited', () => {
    expect(theme.borderRadius.control).toBe('var(--radius-control)');
    expect(theme.borderRadius.card).toBe('var(--radius-card)');
    expect(css).toMatch(/--radius-control:\s*8px/);
    expect(css).toMatch(/--radius-card:\s*12px/);
    for (const file of SHARED_COMPONENTS.filter((f) => fs.existsSync(path.join(root, f)))) {
      const found = radiusClasses(read(file));
      expect(found.filter((c) => !ALLOWED.has(c)), file).toEqual([]);
    }
  });

  it('notices a radius outside the three', () => {
    expect(radiusClasses('<div className="rounded-xl p-4 sm:rounded-lg">').filter((c) => !ALLOWED.has(c))).toEqual(['rounded-xl', 'rounded-lg']);
  });
});

describe('motion', () => {
  const infinite = (src: string) => src.match(/(animation[^;{}]*\binfinite\b|animation-iteration-count:\s*infinite|\w+\s+[\d.]+m?s[^'",;]*\binfinite\b)/g) ?? [];

  it('site-design-system: No looping animation', () => {
    expect(infinite(css)).toEqual([]);
    expect(infinite(stripComments(read('tailwind.config.js')))).toEqual([]);
    for (const [name, value] of Object.entries(theme.animation as Record<string, string>)) {
      expect(value, `animation ${name}`).not.toMatch(/infinite/);
    }
  });

  it('notices a planted looping animation', () => {
    expect(infinite('.x { animation: spin 1s linear infinite; }').length).toBe(1);
    expect(infinite(".float { animation: 'float 3s ease-in-out infinite' }").length).toBe(1);
    expect(infinite('.x { animation-iteration-count: infinite; }').length).toBe(1);
  });

  it('defines three durations and one easing curve', () => {
    for (const d of ['fast', 'base', 'slow']) expect(css).toMatch(new RegExp(`--duration-${d}:\\s*\\d+ms`));
    expect(css.match(/--ease[\w-]*:/g)).toEqual(['--ease:']);
    expect(theme.transitionDuration).toEqual({ fast: 'var(--duration-fast)', base: 'var(--duration-base)', slow: 'var(--duration-slow)' });
    expect(theme.transitionTimingFunction.DEFAULT).toBe('var(--ease)');
  });

  it('site-design-system: Reduced motion respected', () => {
    const global = /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*\*,\s*\*::before,\s*\*::after\s*\{([^}]*)\}\s*\}/.exec(css);
    expect(global, 'a global reduced-motion rule').toBeTruthy();
    const body = global![1];
    expect(body).toMatch(/animation-duration:\s*0\.01ms\s*!important/);
    expect(body).toMatch(/animation-iteration-count:\s*1\s*!important/);
    expect(body).toMatch(/transition-duration:\s*0\.01ms\s*!important/);
    expect(body).toMatch(/scroll-behavior:\s*auto\s*!important/);
    // Smooth scrolling is only switched on when the visitor has not asked for reduced motion.
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{\s*html\s*\{\s*scroll-behavior:\s*smooth/);
  });
});

describe('fonts', () => {
  /** Platform fonts that are named in a stack but are never downloaded. */
  const PLATFORM = new Set(['-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'SF Pro Display', 'Helvetica Neue', 'system-ui', 'ui-monospace', 'sans-serif', 'monospace', 'serif']);
  const families = (src: string) => [...src.matchAll(/font-family:\s*([^;]+);/g)].flatMap((m) => m[1].split(',').map((f) => f.trim().replace(/^['"]|['"]$/g, '')));
  /** Family name a @fontsource import provides, for example 'JetBrains Mono'. */
  const norm = (f: string) => f.toLowerCase().replace(/[\s-]/g, '');
  const loaded = (src: string) => [...src.matchAll(/@fontsource(?:-variable)?\/([\w-]+)\//g)].map((m) => norm(m[1]));

  const declared = (cssText: string, configFonts: Record<string, string[]>) => [...new Set([...families(cssText), ...Object.values(configFonts).flat()])].filter((f) => !PLATFORM.has(f)).map((f) => norm(f.replace(/ Variable$/, '')));

  function unusedOrUnloaded(cssText: string, configFonts: Record<string, string[]>, entry: string) {
    const imports = loaded(entry);
    const names = declared(cssText, configFonts);
    return {
      /** Loaded by an import but named in no stack: shipped and never used. */
      unused: imports.filter((i) => !names.includes(i)),
      /** Named in a stack but neither loaded nor a platform font: declared and never available. */
      unloaded: names.filter((n) => !imports.includes(n)),
    };
  }

  it('site-quality: No unused fonts', () => {
    const result = unusedOrUnloaded(css, theme.fontFamily as Record<string, string[]>, read('index.tsx'));
    expect(result).toEqual({ unused: [], unloaded: [] });
    expect([...new Set(loaded(read('index.tsx')))]).toEqual(['jetbrainsmono']);
  });

  it('notices an unused font declaration', () => {
    const entry = "import '@fontsource-variable/inter/wght.css';\nimport '@fontsource-variable/jetbrains-mono/wght.css';";
    expect(unusedOrUnloaded('html { font-family: system-ui, sans-serif; }', { mono: ['JetBrains Mono Variable'] }, entry).unused).toEqual(['inter']);
    expect(unusedOrUnloaded("html { font-family: 'Fira Code', system-ui; }", { mono: ['JetBrains Mono'] }, entry).unloaded).toEqual(['firacode']);
  });
});
