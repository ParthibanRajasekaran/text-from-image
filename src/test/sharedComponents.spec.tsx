/**
 * Scenarios of site-design-system "Shared page components" at component level: PageHero, Card,
 * RouteFallback and the build-time version module. Page-level checks of the hero on /provenance
 * and /developers come with the pages that adopt it.
 */
import React from 'react';
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PageHero } from '../../components/ui/PageHero';
import { Card } from '../../components/ui/Card';
import { RouteFallback } from '../../components/ui/RouteFallback';
import { RENDERCHECK_VERSION } from '../version';

const root = path.join(__dirname, '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

describe('PageHero', () => {
  const actions = [
    { label: 'Install', href: '#install' },
    { label: 'Read the docs', href: '/developers', variant: 'outline' as const },
  ];

  it('site-design-system: Hero on docs pages', () => {
    const { container } = render(
      <MemoryRouter>
        <PageHero eyebrow="Provenance" title="Read what an image says about itself" lead="A reader for metadata." actions={actions} sample={<pre>npx rendercheck</pre>} />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Read what an image says about itself');
    expect(screen.getByText('Provenance').className).toMatch(/text-eyebrow/);
    expect(screen.getByText('A reader for metadata.')).toBeTruthy();
    expect(within(container).getAllByRole('link')).toHaveLength(2);
    expect(container.querySelector('pre')?.textContent).toBe('npx rendercheck');
  });

  it('shows at most two actions', () => {
    render(
      <MemoryRouter>
        <PageHero eyebrow="Docs" title="Title" lead="Lead" actions={[...actions, { label: 'Third', href: '/third' }] as never} />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['Install', 'Read the docs']);
  });

  it('reads the version from the build, never from the page', () => {
    render(
      <MemoryRouter>
        <PageHero eyebrow="Docs" title="Title" lead="Lead" showVersion />
      </MemoryRouter>,
    );
    expect(screen.getByText(`v${RENDERCHECK_VERSION}`)).toBeTruthy();
    expect(read('components/ui/PageHero.tsx')).not.toMatch(/\b\d+\.\d+\.\d+\b/);
  });
});

describe('Card', () => {
  it('uses the card radius and a hairline border', () => {
    const { container } = render(
      <Card title="Cards" eyebrow="Part">
        <p>Body</p>
      </Card>,
    );
    const card = container.firstElementChild as HTMLElement;
    expect(card.className).toMatch(/rounded-card/);
    expect(card.className).toMatch(/\bborder\b/);
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('Cards');
    expect(screen.getByText('Body')).toBeTruthy();
  });
});

describe('RouteFallback', () => {
  it('site-design-system: Fallback keeps layout', () => {
    const { container } = render(<RouteFallback />);
    const fallback = container.querySelector('[data-route-fallback]') as HTMLElement;
    expect(fallback).toBeTruthy();
    // Same container as the pages and a fixed minimum height, so the footer does not jump.
    expect(fallback.className).toMatch(/min-h-screen/);
    expect(fallback.querySelector('.max-w-container')).toBeTruthy();
    expect(fallback.getAttribute('aria-busy')).toBe('true');
    expect(within(fallback).getByText('Loading')).toBeTruthy();
  });
});

describe('build-time version', () => {
  it('site-design-system: Version from the build', () => {
    const pkg = JSON.parse(read('packages/rendercheck/package.json')) as { version: string };
    expect(RENDERCHECK_VERSION).toBe(pkg.version);
    expect(RENDERCHECK_VERSION).toMatch(/^\d+\.\d+\.\d+/);
  });
});
