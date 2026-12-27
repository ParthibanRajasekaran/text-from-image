/**
 * The primary call to action is the signal colour with the signal foreground (4.5 to 1 in both themes, see
 * src/test/contrast.spec.ts), and buttons stay full radius: buttons and badges are the only full-radius elements.
 */
import React from 'react';
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Button } from './Button';

describe('Button', () => {
  it('draws the solid button in the signal colour and keeps the full radius', () => {
    render(
      <MemoryRouter>
        <Button href="/developers">Read the docs</Button>
      </MemoryRouter>,
    );
    const cls = screen.getByRole('link').className;
    expect(cls).toMatch(/\bbg-signal\b/);
    expect(cls).toMatch(/\btext-signal-foreground\b/);
    expect(cls).toMatch(/\brounded-full\b/);
  });

  it('uses the signal colour for the primary call to action on the home hero', () => {
    const root = path.join(__dirname, '..', '..');
    for (const f of ['components/home/HeroStage.tsx', 'components/home/HomepageMinimalPremium.tsx']) {
      const src = fs.readFileSync(path.join(root, f), 'utf8');
      const cta = /href=\{?["']?[^>]*developers[^>]*className="([^"]*)"/is.exec(src);
      expect(cta?.[1], f).toMatch(/\bbg-signal\b[^"]*\btext-signal-foreground\b/);
    }
  });
});
