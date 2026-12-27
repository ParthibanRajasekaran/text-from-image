import React from 'react';
import { Button } from './Button';
import { RENDERCHECK_VERSION } from '../../src/version';

export interface HeroAction {
  label: string;
  /** Internal path, in-page anchor or absolute URL. */
  href: string;
  variant?: 'solid' | 'outline';
  external?: boolean;
}

export interface PageHeroProps {
  eyebrow: string;
  title: string;
  lead: React.ReactNode;
  /** At most two are shown. */
  actions?: HeroAction[];
  /** An optional code sample under the lead, usually a CodeBlock. */
  sample?: React.ReactNode;
  /** Show the package version in the eyebrow. It comes from the build, never from the page. */
  showVersion?: boolean;
  className?: string;
}

/**
 * PageHero: the opening of a docs or product page. One eyebrow, one level-one heading, a lead,
 * up to two actions and an optional code sample, in the same order and sizes on every page.
 */
export function PageHero({ eyebrow, title, lead, actions = [], sample, showVersion = false, className = '' }: PageHeroProps) {
  return (
    <div data-page-hero className={`${sample ? 'lg:grid lg:grid-cols-2 lg:items-center lg:gap-12' : ''} ${className}`}>
      <div className="min-w-0 max-w-prose">
        <p className="mb-3 flex items-center gap-3 text-eyebrow uppercase text-muted-foreground">
          <span data-hero-eyebrow className="text-eyebrow uppercase">{eyebrow}</span>
          {showVersion && <span className="rounded-full border border-border px-2 py-0.5 font-mono text-eyebrow normal-case">v{RENDERCHECK_VERSION}</span>}
        </p>
        <h1 className="mb-4 mt-0 text-h1 text-foreground md:text-display">{title}</h1>
        <div data-hero-lead className="mb-0 text-body text-muted-foreground">{lead}</div>
        {actions.length > 0 && (
          <div data-hero-actions className="mt-8 flex flex-wrap items-center gap-3">
            {actions.slice(0, 2).map((a, i) => (
              <Button key={a.label} href={a.href} external={a.external} variant={a.variant ?? (i === 0 ? 'solid' : 'outline')} size="md">
                {a.label}
              </Button>
            ))}
          </div>
        )}
      </div>
      {sample && (
        <div data-hero-sample className="mt-8 min-w-0 lg:mt-0">
          {sample}
        </div>
      )}
    </div>
  );
}
