import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CopyButton } from '../../components/home/ScrollKit';

describe('CopyButton', () => {
  it('writes to the clipboard and confirms', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<CopyButton text="npm i -D x" />);
    fireEvent.click(screen.getByRole('button', { name: /copy code/i }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Copied to clipboard'));
    expect(writeText).toHaveBeenCalledWith('npm i -D x');
  });

  it('site-quality: Stable name', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    render(<CopyButton text="x" label="Copy install command" />);
    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-label')).toBe('Copy install command');
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Copied to clipboard'));
    expect(screen.getByRole('button').getAttribute('aria-label')).toBe('Copy install command');
  });

  it('site-quality: Live region outside the button', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    render(<CopyButton text="x" />);
    fireEvent.click(screen.getByRole('button'));
    const region = await screen.findByRole('status');
    await waitFor(() => expect(region.textContent).toBe('Copied to clipboard'));
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(screen.getByRole('button').contains(region)).toBe(false);
    expect(document.querySelectorAll('[role="status"]').length).toBe(1);
  });

  it('keeps animating after the copy confirmation without throwing in the animation frame loop', async () => {
    // A spring cannot take three keyframes, and the error surfaces a few frames after the click,
    // outside any assertion. Waiting past the pulse makes the run fail if it comes back.
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    render(<CopyButton text="x" />);
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Copied to clipboard'));
    await new Promise((r) => setTimeout(r, 600));
    expect(screen.getByRole('button')).toBeTruthy();
  });

  it('stays quiet when the clipboard is unavailable', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } });
    render(<CopyButton text="x" />);
    fireEvent.click(screen.getByRole('button', { name: /copy code/i }));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByRole('button', { name: /copy code/i })).toBeTruthy();
  });
});
