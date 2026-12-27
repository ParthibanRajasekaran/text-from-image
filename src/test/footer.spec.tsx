import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Footer } from '../../components/shell/Footer';
import { router } from '../../router';

function paths(): Set<string> {
  const out = new Set<string>(['/']);
  const walk = (routes: any[], base = '') => {
    for (const r of routes) {
      const full = r.path ? `${base}/${r.path}`.replace(/\/+/g, '/') : base;
      if (r.path !== undefined) out.add(full === '' ? '/' : full);
      if (r.children) walk(r.children, full);
    }
  };
  walk(router.routes as any[]);
  return out;
}

describe('footer', () => {
  it('has the four columns and every internal link points at a real route', () => {
    const { container } = render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );
    // The columns are Product, Docs, Trust and Project (site-structure: Footer columns replaced Developers and About).
    for (const t of ['Product', 'Docs', 'Trust', 'Project']) {
      expect(screen.getByRole('heading', { name: t })).toBeTruthy();
    }
    const known = paths();
    const internal = [...container.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')!);
    expect(internal.length).toBeGreaterThan(10);
    // a link with a #fragment must point at a route; the fragment is stripped for the lookup
    expect(internal).toContain('/security#report');
    for (const href of internal) expect(known.has(href.split('#')[0]), href).toBe(true);
  });

  it('no longer lists a feature claim or a personal profile as a link', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );
    expect(screen.queryByText('No data persistence by default')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Author Profile' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Case Studies' })).toBeNull();
  });
});
