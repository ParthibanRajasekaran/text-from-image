import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { Header } from '../../components/shell/Header';

afterEach(cleanup);

function LocationIndicator() {
  const location = useLocation();
  return <output aria-label="Current route">{location.pathname}</output>;
}

describe('mobile navigation route changes', () => {
  it('closes on navigation and can reopen on the destination route', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Header theme="light" onToggleTheme={() => {}} />
        <LocationIndicator />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const dialog = screen.getByRole('dialog', { name: 'Mobile navigation' });
    await user.click(within(dialog).getByRole('link', { name: 'Docs' }));

    expect(screen.getByLabelText('Current route').textContent).toBe('/developers');
    expect(screen.queryByRole('dialog', { name: 'Mobile navigation' })).toBeNull();
    const toggle = screen.getByRole('button', { name: 'Open menu' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    await user.click(toggle);
    const reopened = screen.getByRole('dialog', { name: 'Mobile navigation' });
    expect(within(reopened).getByRole('link', { name: 'Docs' }).getAttribute('aria-current')).toBe('page');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Mobile navigation' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open menu' }));
  });
});
