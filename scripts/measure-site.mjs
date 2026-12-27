#!/usr/bin/env node
/**
 * Repeatable site measurements for the redesign: layout shift (CLS), `main` landmark count, control
 * sizes and horizontal overflow, per route and viewport.
 *
 *   npm run build && node scripts/measure-site.mjs
 *   node scripts/measure-site.mjs --routes /,/provenance --widths 375,1440 --json out.json
 *   node scripts/measure-site.mjs --url http://127.0.0.1:4173   (measure a server that is already running)
 *   node scripts/measure-site.mjs --shifts                       (print every shift with its source nodes)
 *   node scripts/measure-site.mjs --shots dir                    (also save a full-page screenshot per route and width)
 *
 * It serves ./dist with e2e/server.mjs (the real vercel.json headers, including the CSP; `vite preview`
 * ignores vercel.json), launches Chromium from the Playwright in devDependencies, and exits 0 always
 * unless --max-cls is given, in which case it exits 1 when any route exceeds that value.
 */
/* global process, console, document, getComputedStyle, window, PerformanceObserver */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const DEFAULT_ROUTES = ['/', '/provenance', '/developers'];
export const DEFAULT_WIDTHS = [375, 1440];
const HEIGHT = { 375: 812 };

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}
const flag = (name) => process.argv.includes(`--${name}`);

/** Runs in the page before any script: records layout shifts that are not caused by input. */
function installObserver() {
  window.__cls = { total: 0, shifts: [] };
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue;
      window.__cls.total += e.value;
      window.__cls.shifts.push({
        value: e.value,
        at: Math.round(e.startTime),
        sources: (e.sources || []).map((s) => {
          const n = s.node;
          if (!n) return 'removed node';
          const el = n.nodeType === 1 ? n : n.parentElement;
          const id = el && el.id ? `#${el.id}` : '';
          const cls = el && typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : '';
          return `${el ? el.tagName.toLowerCase() : '?'}${id}${cls}`;
        }),
      });
    }
  }).observe({ type: 'layout-shift', buffered: true });
}

/** Runs in the page after load. Returns landmarks, overflow and control sizes. */
function inspectPage() {
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const mains = [...document.querySelectorAll('main, [role="main"]')];
  const controls = [...document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"]')]
    .filter(visible)
    .filter((el) => !(el instanceof HTMLInputElement && el.type === 'file'));
  const describe = (el) => {
    const r = el.getBoundingClientRect();
    const area = el.closest('header') ? 'header' : el.closest('footer') ? 'footer' : el.closest('pre, [data-code-block]') ? 'code' : 'page';
    // An inline link inside a sentence is exempt from the target size rule (WCAG 2.5.8).
    const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && !!el.closest('p, li, dd, td');
    return {
      area,
      inline,
      label: (el.getAttribute('aria-label') || el.textContent || el.getAttribute('href') || '').trim().slice(0, 40),
      width: Math.round(r.width),
      height: Math.round(r.height),
    };
  };
  const all = controls.map(describe);
  return {
    mainCount: mains.length,
    mainTags: mains.map((m) => `${m.tagName.toLowerCase()}${m.id ? '#' + m.id : ''}${m.getAttribute('role') ? '[role=' + m.getAttribute('role') + ']' : ''}`),
    overflowPx: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    h1Count: document.querySelectorAll('h1').length,
    controlCount: all.length,
    under44: all.filter((c) => !c.inline && c.height < 44).map((c) => `${c.area} "${c.label}" ${c.width}x${c.height}`),
    under24: all.filter((c) => !c.inline && c.height < 24).map((c) => `${c.area} "${c.label}" ${c.width}x${c.height}`),
    // The areas the redesign names: header, footer and code controls.
    headerFooterCode: all.filter((c) => c.area !== 'page').map((c) => `${c.area} "${c.label}" ${c.width}x${c.height}`),
  };
}

/** Measure one route at one width. `settleMs` is how long layout shift is observed after load. */
export async function measureRoute(browser, origin, route, width, settleMs = 3000, shotDir) {
  const context = await browser.newContext({
    viewport: { width, height: HEIGHT[width] || 900 },
    deviceScaleFactor: 1,
    hasTouch: width < 768,
    isMobile: width < 768,
  });
  const page = await context.newPage();
  await page.addInitScript(installObserver);
  await page.goto(origin + route, { waitUntil: 'load' });
  await page.waitForTimeout(settleMs);
  await page.waitForLoadState('networkidle').catch(() => {});
  const cls = await page.evaluate(() => window.__cls);
  const info = await page.evaluate(inspectPage);
  if (shotDir) {
    fs.mkdirSync(shotDir, { recursive: true });
    const name = `${route === '/' ? 'home' : route.slice(1).replace(/[^\w-]+/g, '-')}-${width}.png`;
    await page.screenshot({ path: path.join(shotDir, name), fullPage: true });
  }
  await context.close();
  return { route, width, cls: Number(cls.total.toFixed(4)), shifts: cls.shifts, ...info };
}

async function startServer() {
  const port = String(4300 + Math.floor(Math.random() * 500));
  const child = spawn(process.execPath, [path.join(root, 'e2e', 'server.mjs')], { env: { ...process.env, PORT: port }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (d) => String(d).includes('e2e server on') && resolve());
    child.on('exit', (c) => reject(new Error(`server exited with ${c}`)));
  });
  return { origin: `http://127.0.0.1:${port}`, stop: () => child.kill() };
}

async function main() {
  if (!fs.existsSync(path.join(root, 'dist', 'index.html')) && !arg('url')) {
    console.error('dist/ not found. Run `npm run build` first (with VITE_UX_V2=true).');
    process.exit(2);
  }
  const routes = (arg('routes') || DEFAULT_ROUTES.join(',')).split(',');
  const widths = (arg('widths') || DEFAULT_WIDTHS.join(',')).split(',').map(Number);
  const settle = Number(arg('settle', '3000'));
  const maxCls = arg('max-cls') === undefined ? undefined : Number(arg('max-cls'));
  const server = arg('url') ? { origin: arg('url'), stop() {} } : await startServer();
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const route of routes) for (const width of widths) results.push(await measureRoute(browser, server.origin, route, width, settle, arg('shots')));
  } finally {
    await browser.close();
    server.stop();
  }

  console.log('route'.padEnd(14), 'width', 'CLS'.padEnd(8), 'main', 'h1', 'overflow', '<44px', '<24px');
  for (const r of results) {
    console.log(r.route.padEnd(14), String(r.width).padEnd(5), String(r.cls).padEnd(8), String(r.mainCount).padEnd(4), String(r.h1Count).padEnd(2), String(r.overflowPx).padEnd(8), String(r.under44.length).padEnd(5), r.under24.length);
  }
  if (flag('shifts')) {
    for (const r of results.filter((x) => x.shifts.length)) {
      console.log(`\n${r.route} @${r.width}`);
      for (const s of r.shifts) console.log(`  ${s.value.toFixed(4)} at ${s.at}ms: ${s.sources.join(', ')}`);
    }
  }
  if (flag('controls')) {
    for (const r of results) {
      console.log(`\n${r.route} @${r.width} main: ${r.mainTags.join(', ')}`);
      for (const c of r.under44) console.log(`  under 44: ${c}`);
    }
  }
  const out = arg('json');
  if (out) fs.writeFileSync(out, JSON.stringify(results, null, 2));
  if (maxCls !== undefined && results.some((r) => r.cls >= maxCls)) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e);
    process.exit(2);
  });
}
