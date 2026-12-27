import { test, expect, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { measureRoute } from '../scripts/measure-site.mjs';

/**
 * Quality gates from the PRD (C5, C6), run against the production build:
 *   - axe-core: no serious or critical accessibility violations on any public route
 *   - at 390px wide: no horizontal scroll, and every control is at least 44x44 CSS px
 *     (inline links inside running text are exempt, as in WCAG 2.5.8)
 */

const ROUTES = [
  '/',
  '/rendercheck',
  '/developers',
  '/provenance',
  '/labs',
  '/access',
  '/verify-debt-score',
  '/verify-debt-score#r=012200000', // a finished result: radar, share buttons
  '/redact-image',
  '/ai-ui-bug-gallery',
  '/ocr-challenge-lab',
  '/changelog',
  '/privacy-policy',
  '/terms',
  '/security',
  '/case-studies', // hidden (noindex) but routable
  '/about',
  '/contact',
  '/playwright-ocr-testing',
  '/cypress-ocr-testing',
  '/what-is-verification-debt',
];

const require = createRequire(import.meta.url);
const AXE_SOURCE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

async function runAxe(page: Page) {
  // Contrast is measured on what is painted, so let entrance animations stop changing first.
  await page.evaluate(async () => { const snap = () => [...document.querySelectorAll('[style*="opacity"]')].map((e) => getComputedStyle(e).opacity).join(','); let prev = snap(); for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 250)); const cur = snap(); if (cur === prev) return true; prev = cur; } return false; });
  await page.evaluate(AXE_SOURCE);
  return page.evaluate(async () => {
    // @ts-expect-error axe is injected above
    const r = await window.axe.run(document, { resultTypes: ['violations'] });
    return r.violations
      .filter((v: { impact?: string }) => v.impact === 'serious' || v.impact === 'critical')
      .map((v: { id: string; impact: string; help: string; nodes: { target: unknown[] }[] }) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.slice(0, 4).map((n) => String(n.target)),
        count: v.nodes.length,
      }));
  });
}

for (const scheme of ['light', 'dark'] as const) {
test.describe(`accessibility (axe-core, ${scheme})`, () => {
  test.use({ colorScheme: scheme });
  for (const route of ROUTES) {
    test(`${route} has no serious or critical violations`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1').first()).toBeVisible();
      expect(await runAxe(page)).toEqual([]);
    });
  }

  test('/image-to-text after reading an image has no serious or critical violations', async ({ page }) => {
    await page.goto('/image-to-text');
    await page.setInputFiles('#glass-dropzone-file-input', 'e2e/fixtures/ocr-sample.png');
    await expect(page.getByTestId('scan-reveal')).toBeVisible({ timeout: 60_000 });
    expect(await page.getByTestId('scan-box').count()).toBeGreaterThan(0);
    expect(await runAxe(page)).toEqual([]);
  });
});
}

test.describe('mobile layout at 390px', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const route of ROUTES) {
    test(`${route}: no horizontal scroll, touch targets are 44px`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1').first()).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);

      const small = await page.evaluate(() => {
        const MIN = 44;
        const sel = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"]';
        const out: string[] = [];
        for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
          const cs = getComputedStyle(el);
          if (cs.visibility === 'hidden' || cs.display === 'none') continue;
          if (el.closest('[aria-hidden="true"]')) continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          // sr-only / skip links that are clipped to 1px
          if (r.width <= 1 || r.height <= 1) continue;
          // an inline link inside a sentence is exempt
          if (el.tagName === 'A' && cs.display === 'inline' && el.closest('p, li, dd, td')) {
            const parent = el.closest('p, li, dd, td') as HTMLElement;
            if ((parent.textContent ?? '').trim().length > (el.textContent ?? '').trim().length + 10) continue;
          }
          // a file input that is visually hidden behind a button
          if (el instanceof HTMLInputElement && el.type === 'file') continue;
          // a checkbox or radio is operated through its label, which is the real target
          if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
            const lr = el.closest('label')?.getBoundingClientRect();
            if (lr && lr.width >= MIN && lr.height >= MIN) continue;
          }
          if (r.width < MIN || r.height < MIN) {
            const label = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('href') || '').trim().slice(0, 40);
            out.push(`${el.tagName.toLowerCase()} "${label}" ${Math.round(r.width)}x${Math.round(r.height)}`);
          }
        }
        return out;
      });
      expect(small, 'controls smaller than 44x44').toEqual([]);
    });
  }
});

/**
 * site-redesign (change redesign-site-enterprise): measured requirements of site-quality and
 * site-design-system. Layout shift, overflow and target sizes come from scripts/measure-site.mjs,
 * so the script and these tests cannot disagree.
 */
const MEASURED_ROUTES = ['/', '/provenance', '/developers'];
const MEASURED_WIDTHS = [375, 1440];

test.describe('site redesign: measured quality', () => {
  test('site-quality: Shift below threshold', async ({ browser, baseURL }) => {
    for (const route of MEASURED_ROUTES) {
      for (const width of MEASURED_WIDTHS) {
        const r = await measureRoute(browser, baseURL!, route, width, 3000);
        expect(r.cls, `${route} at ${width}px shifted ${r.cls}: ${JSON.stringify(r.shifts)}`).toBeLessThan(0.1);
      }
    }
  });

  test('site-quality: No page overflow', async ({ browser, baseURL }) => {
    for (const route of MEASURED_ROUTES) {
      const r = await measureRoute(browser, baseURL!, route, 375, 500);
      expect(r.overflowPx, `${route} at 375px scrolls sideways by ${r.overflowPx}px`).toBeLessThanOrEqual(0);
    }
  });

  test('site-quality: Header copy control size', async ({ browser, baseURL }) => {
    // On a touch tablet the header shows the install pill, and its copy control is a 44 px target.
    const touch = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
    const tablet = await touch.newPage();
    await tablet.goto(baseURL! + '/');
    const copy = tablet.locator('header').getByRole('button', { name: /copy install command/i });
    await expect(copy).toBeVisible();
    expect((await copy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await touch.close();

    // With a mouse it is at least the 24 px minimum target.
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const wide = await desktop.newPage();
    await wide.goto(baseURL! + '/');
    const wideCopy = wide.locator('header').getByRole('button', { name: /copy install command/i });
    expect((await wideCopy.boundingBox())!.height).toBeGreaterThanOrEqual(24);
    await desktop.close();

    // At 375 px every control in the header is a 44 px target.
    const r = await measureRoute(browser, baseURL!, '/', 375, 500);
    expect(r.headerFooterCode.filter((c: string) => c.startsWith('header ')).filter((c: string) => Number(/x(\d+)$/.exec(c)![1]) < 44)).toEqual([]);
  });

  test('site-quality: Footer link spacing', async ({ browser, baseURL }) => {
    for (const width of MEASURED_WIDTHS) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 768, isMobile: width < 768 });
      const page = await context.newPage();
      await page.goto(baseURL! + '/provenance');
      const heights = await page.locator('footer a').evaluateAll((els) => els.map((e) => ({ label: (e.textContent ?? '').trim().slice(0, 30), h: e.getBoundingClientRect().height })));
      expect(heights.length).toBeGreaterThan(8);
      expect(heights.filter((x) => x.h < 24), `footer links under 24 px at ${width}px`).toEqual([]);
      await context.close();
    }
  });

  test('site-quality: Focus not obscured', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    for (const route of ['/developers', '/provenance']) {
      await page.goto(baseURL! + route);
      await page.waitForLoadState('networkidle');
      await page.locator('h1').first().click();
      const hidden: string[] = [];
      for (let i = 0; i < 70; i++) {
        await page.keyboard.press('Tab');
        // Smooth scrolling moves the page after focus does, so wait until it has stopped.
        await page.evaluate(async () => {
          // Stable for three samples in a row: on a slow runner the scroll can start later than 50 ms
          // after focus, so a single unchanged sample is not proof that it has finished.
          let last = -1;
          let stable = 0;
          for (let n = 0; n < 80 && stable < 3; n++) {
            stable = window.scrollY === last ? stable + 1 : 0;
            last = window.scrollY;
            await new Promise((r) => setTimeout(r, 50));
          }
        });
        const state = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return null;
          const header = document.querySelector('header')!.getBoundingClientRect();
          const r = el.getBoundingClientRect();
          // The skip link is drawn above the header (z-50 over z-40) when it has focus, so it is never covered.
          return { inHeader: !!el.closest('header') || el.matches('a[href="#main-content"]'), top: r.top, bottom: r.bottom, header: header.bottom, vh: window.innerHeight, label: (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30) };
        });
        if (!state || state.inHeader) continue;
        // Fully visible: below the sticky header and inside the viewport.
        if (state.top < state.header - 0.5 || state.bottom > state.vh + 0.5) hidden.push(`${route} ${state.label} top ${Math.round(state.top)} header ${Math.round(state.header)}`);
      }
      expect(hidden).toEqual([]);
    }
    await context.close();
  });

  test('site-design-system: Copy control size', async ({ browser, baseURL }) => {
    for (const width of MEASURED_WIDTHS) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      await page.goto(baseURL! + '/developers');
      const buttons = page.locator('[data-code-block] button');
      expect(await buttons.count()).toBeGreaterThan(3);
      const heights = await buttons.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
      expect(heights.filter((h) => h < 44), `code block copy controls under 44 px at ${width}px`).toEqual([]);
      await context.close();
    }
  });

  test('site-quality: Stable name', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await context.newPage();
    await page.goto(baseURL! + '/developers');
    const button = page.locator('[data-code-block] button').first();
    const before = await button.getAttribute('aria-label');
    await button.click();
    await expect(page.locator('[data-code-block] [role="status"]').first()).toHaveText('Copied to clipboard');
    expect(await button.getAttribute('aria-label')).toBe(before);
    await context.close();
  });
});

test.describe('site redesign: pages', () => {
  test('site-design-system: Diagrams fit small screens', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto(baseURL! + '/provenance');
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'page overflow in px at 375').toBeLessThanOrEqual(0);
    const figures = await page.locator('figure[data-diagram]').evaluateAll((figs) =>
      figs.map((f) => {
        const svg = f.querySelector('svg')!;
        const r = svg.getBoundingClientRect();
        const vb = svg.viewBox.baseVal;
        const scale = r.width / vb.width;
        const sizes = [...svg.querySelectorAll('text')].map((t) => parseFloat(getComputedStyle(t).fontSize) * scale);
        return { id: f.getAttribute('data-diagram'), width: r.width, right: r.right, minText: Math.min(...sizes) };
      }),
    );
    expect(figures.length).toBe(3);
    for (const f of figures) {
      expect(f.right, `${f.id} stays inside the viewport`).toBeLessThanOrEqual(375);
      expect(f.minText, `${f.id} smallest text in px`).toBeGreaterThanOrEqual(11);
    }
    await context.close();
  });

  test('site-quality: Header copy control size at 375 px in the mobile menu', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto(baseURL! + '/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const copy = page.getByRole('dialog', { name: 'Mobile navigation' }).getByRole('button', { name: /copy install command/i });
    await expect(copy).toBeVisible();
    expect((await copy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const links = await page.getByRole('dialog', { name: 'Mobile navigation' }).locator('a').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(links.filter((h) => h < 44)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await context.close();
  });

  test('home hero keeps a gutter at 375 px (right edges, not only scrollWidth)', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto(baseURL! + '/');
    await page.waitForLoadState('networkidle');
    const edges = await page.evaluate(() => {
      const hero = document.querySelector('[data-hero-copy]') as HTMLElement;
      return [...hero.querySelectorAll('h1, p, a, [data-code-block], [data-hero-terminal]')].map((e) => ({ tag: e.tagName.toLowerCase(), text: (e.textContent ?? '').trim().slice(0, 24), left: e.getBoundingClientRect().left, right: e.getBoundingClientRect().right }));
    });
    expect(edges.length).toBeGreaterThan(4);
    // the page gutter is 16 px: nothing starts left of 15 or ends right of 360
    expect(edges.filter((e) => e.left < 15 || e.right > 360), JSON.stringify(edges.filter((e) => e.left < 15 || e.right > 360))).toEqual([]);
    await context.close();
  });
});
