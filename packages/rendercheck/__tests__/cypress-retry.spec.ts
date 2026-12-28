import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AssertionOptions } from '../src/core/types';

const expected = 'Total: $14.00';
const screenshotPath = 'cypress/screenshots/checkout.cy.js/rendercheck.png';
const failed = { pass: false, message: 'expected text not found', read: 'Loading', confidence: 90 };
const passed = { pass: true, message: '', read: expected, confidence: 96 };

type Subject = { text(): string } | undefined;
type CaptureOptions = { overwrite: boolean; onAfterScreenshot: (el: unknown, props: { path: string }) => void };
type MatchText = (subject: Subject, expected: string, options: AssertionOptions) => Promise<unknown>;

async function setup(reports: (typeof failed)[], onWait?: () => void) {
  let now = 0;
  let attempt = 0;
  const screenshot = vi.fn(async (_name: string, options: CaptureOptions) => {
    options.onAfterScreenshot(undefined, { path: screenshotPath });
  });
  const readFile = vi.fn(async (_path: string, _encoding: string) => 'image-bytes');
  const task = vi.fn(async (_name: string, _args: unknown) => {
    const report = reports[attempt++];
    if (!report) throw new Error('unexpected extra attempt');
    return report;
  });
  const wait = vi.fn(async (ms: number) => {
    now += ms;
    onWait?.();
  });
  const add = vi.fn();
  vi.stubGlobal('Cypress', { Commands: { add }, spec: { relative: 'checkout.cy.js' } });
  vi.stubGlobal('cy', { screenshot, readFile, task, wait, wrap: () => ({ screenshot }) });
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  await import('../src/cypress/index');
  const matchText = add.mock.calls.find((call) => call[0] === 'matchText')![2] as MatchText;
  return { matchText, screenshot, readFile, task, wait };
}

describe('Cypress assertion retries and screenshots', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('reads late-rendering element text again and uses explicit retry options', async () => {
    let text = 'Loading';
    const subject = { text: () => text };
    const h = await setup([failed, passed], () => { text = expected; });
    await expect(h.matchText(subject, expected, { timeout: 1000, interval: 125 })).resolves.toEqual(passed);
    expect(h.wait).toHaveBeenCalledExactlyOnceWith(125, { log: false });
    expect(h.task.mock.calls.map((call) => call[1])).toEqual([
      expect.objectContaining({ domText: 'Loading', expected }),
      expect.objectContaining({ domText: expected, expected }),
    ]);
    expect(h.screenshot).toHaveBeenCalledTimes(2);
    for (const [name, options] of h.screenshot.mock.calls) {
      expect(name).toBe('rendercheck');
      expect(options.overwrite).toBe(true);
    }
    expect(h.readFile.mock.calls.map((call) => call[0])).toEqual([screenshotPath, screenshotPath]);
  });

  it('fails after the configured retry window when the text never appears', async () => {
    const h = await setup([failed, failed, failed]);
    await expect(h.matchText(undefined, expected, { timeout: 500, interval: 250 })).rejects.toThrow(failed.message);
    expect(h.task).toHaveBeenCalledTimes(3);
    expect(h.wait).toHaveBeenCalledTimes(2);
  });

  it('takes only one screenshot with timeout zero', async () => {
    const h = await setup([failed]);
    await expect(h.matchText(undefined, expected, { timeout: 0 })).rejects.toThrow(failed.message);
    expect(h.screenshot).toHaveBeenCalledTimes(1);
    expect(h.wait).not.toHaveBeenCalled();
  });
});
