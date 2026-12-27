/**
 * Scenarios of site-design-system "One code block component" and site-quality "Copy announcements",
 * at component level. The measured 44 px target is also checked in a real browser in e2e/quality.spec.ts.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { CodeBlock } from './CodeBlock';
import samples from '../../src/content/provenance-samples.json';

const writeText = vi.fn().mockResolvedValue(undefined);

beforeEach(() => {
  writeText.mockClear();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterEach(() => cleanup());

/** jsdom has no layout, so give the code area a width and a visible width. */
function withWidths(scrollWidth: number, clientWidth: number) {
  const sw = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollWidth');
  const cw = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get: () => scrollWidth });
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => clientWidth });
  return () => {
    if (sw) Object.defineProperty(HTMLElement.prototype, 'scrollWidth', sw);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollWidth;
    if (cw) Object.defineProperty(HTMLElement.prototype, 'clientWidth', cw);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
  };
}

describe('CodeBlock', () => {
  it('site-design-system: Scroll cue present', () => {
    const restore = withWidths(900, 300);
    try {
      const { container } = render(<CodeBlock code={'x'.repeat(200)} language="bash" filename="Terminal" />);
      const pre = container.querySelector('pre') as HTMLElement;
      expect(container.querySelector('[data-scroll-cue]')).not.toBeNull();
      expect(container.querySelector('[data-scroll-cue]')?.getAttribute('aria-hidden')).toBe('true');
      expect(pre.getAttribute('tabindex')).toBe('0');
      expect((pre.getAttribute('aria-label') ?? '').length).toBeGreaterThan(0);
      // The cue goes away once the end of the line is in view.
      Object.defineProperty(pre, 'scrollLeft', { configurable: true, value: 600 });
      fireEvent.scroll(pre);
      expect(container.querySelector('[data-scroll-cue]')).toBeNull();
    } finally {
      restore();
    }
  });

  it('shows no cue when the code fits, and none when it wraps', () => {
    const fits = withWidths(200, 300);
    const a = render(<CodeBlock code="short" language="bash" />);
    expect(a.container.querySelector('[data-scroll-cue]')).toBeNull();
    fits();
    const overflow = withWidths(900, 300);
    const b = render(<CodeBlock code={'x'.repeat(200)} language="bash" wrap />);
    expect(b.container.querySelector('[data-scroll-cue]')).toBeNull();
    overflow();
  });

  it('site-design-system: Copy control size', () => {
    render(<CodeBlock code="npm i" language="bash" />);
    const button = screen.getByRole('button', { name: 'Copy code' });
    // 44 px is min-h-11 and min-w-11. The browser measurement is in e2e/quality.spec.ts.
    expect(button.className).toMatch(/\bmin-h-11\b/);
    expect(button.className).toMatch(/\bmin-w-11\b/);
  });

  it('site-quality: Stable name', async () => {
    render(<CodeBlock code="npm i" language="bash" />);
    const button = screen.getByRole('button', { name: 'Copy code' });
    fireEvent.click(button);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('npm i'));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Copied to clipboard'));
    expect(button.getAttribute('aria-label')).toBe('Copy code');
    expect(screen.getByRole('button', { name: 'Copy code' })).toBe(button);
  });

  it('site-quality: Live region outside the button', async () => {
    const { container } = render(<CodeBlock code="npm i" language="bash" />);
    const regions = container.querySelectorAll('[role="status"]');
    expect(regions.length).toBe(1);
    const region = regions[0] as HTMLElement;
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.textContent).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
    await waitFor(() => expect(region.textContent).toBe('Copied to clipboard'));
    expect(region.closest('button')).toBeNull();
    expect(screen.getByRole('button', { name: 'Copy code' }).contains(region)).toBe(false);
  });

  it('says so when the clipboard is unavailable', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'));
    render(<CodeBlock code="npm i" language="bash" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/copy failed/i));
  });

  it('renders the output variant with verdict colouring and the same text', () => {
    const { container } = render(<CodeBlock variant="output" code={samples.read.text} language="output" />);
    const pre = container.querySelector('pre') as HTMLElement;
    expect(pre.textContent).toBe(samples.read.text);
    const verdict = [...container.querySelectorAll('[data-token="verdict"]')].map((e) => e.textContent);
    expect(verdict).toEqual(['ai_claim_in_metadata']);
    // The untrusted JSON-encoded line has no coloured token in it.
    for (const el of container.querySelectorAll('[data-token]')) expect(el.textContent).not.toContain('KSampler');
  });

  it('leaves the code variant uncoloured', () => {
    const { container } = render(<CodeBlock code={'# a comment\noutcome: invalid'} language="bash" />);
    expect(container.querySelectorAll('[data-token]').length).toBe(0);
  });

  it('applies maxHeight and wrap', () => {
    const { container } = render(<CodeBlock code="a b c" language="bash" maxHeight={240} wrap />);
    const pre = container.querySelector('pre') as HTMLElement;
    expect(pre.style.maxHeight).toBe('240px');
    expect(pre.className).toMatch(/whitespace-pre-wrap/);
    expect(pre.className).toMatch(/overflow-y-auto/);
  });

  it('names the code area and marks the code element when asked', () => {
    const { container } = render(<CodeBlock code="x" language="bash" ariaLabel="command line examples" dataAttr="data-command" copyLabel="Copy command line examples" />);
    expect(container.querySelector('pre')?.getAttribute('aria-label')).toBe('command line examples');
    expect(container.querySelector('pre code')?.hasAttribute('data-command')).toBe(true);
    expect(screen.getByRole('button').getAttribute('aria-label')).toBe('Copy command line examples');
  });

  it('marks each tone on the verdict words and keeps the words visible', () => {
    const { container } = render(<CodeBlock variant="output" code={'headline: lost\noriginal: outcome ai_claim_in_metadata\nprocessed: outcome no_provenance_found\nconclusive: false\n'} filename="x" />);
    const toned = [...container.querySelectorAll('[data-tone]')].map((e) => [e.textContent, e.getAttribute('data-tone')]);
    expect(toned).toEqual([['lost', 'bad'], ['ai_claim_in_metadata', 'accent'], ['no_provenance_found', 'muted'], ['conclusive: false', 'muted']]);
    expect(container.querySelector('pre')?.textContent).toContain('headline: lost');
  });

  it('has no uppercase transform on the header label, so a command keeps its case', () => {
    const { container } = render(<CodeBlock code="x" filename="npx @rendercheck/sdk provenance photo.png" />);
    const label = container.querySelector('[data-code-label]') as HTMLElement;
    expect(label.textContent).toBe('npx @rendercheck/sdk provenance photo.png');
    expect(label.className).not.toMatch(/\buppercase\b/);
  });

  it('shows a visible scroll hint and a wide fade while the code scrolls, and none when it fits', () => {
    const restore = withWidths(900, 300);
    try {
      const { container } = render(<CodeBlock code={'x'.repeat(200)} language="bash" filename="Terminal" />);
      const hint = container.querySelector('[data-scroll-hint]') as HTMLElement;
      expect(hint).not.toBeNull();
      expect(hint.textContent).toMatch(/scroll/i);
      expect(hint.getAttribute('aria-hidden')).toBe('true');
      expect(container.querySelector('[data-scroll-cue]')?.className).toMatch(/\bw-(12|14|16)\b/);
      expect(container.querySelector('pre')?.className).toMatch(/scrollbar-thin/);
    } finally {
      restore();
    }
    const fits = render(<CodeBlock code="x" language="bash" />);
    expect(fits.container.querySelector('[data-scroll-hint]')).toBeNull();
  });

  it('wraps long command lines on small screens when asked, and scrolls from sm up', () => {
    const { container } = render(<CodeBlock code="npx @rendercheck/sdk provenance diff original.png processed.png --fail-on lost" language="bash" wrap="mobile" />);
    const cls = container.querySelector('pre')!.className;
    expect(cls).toMatch(/\bwhitespace-pre-wrap\b/);
    expect(cls).toMatch(/\bsm:whitespace-pre\b/);
    expect(cls).toMatch(/\bsm:overflow-x-auto\b/);
  });
});
