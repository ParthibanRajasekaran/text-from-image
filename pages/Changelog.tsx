import React from 'react';
import { useSEO } from '../src/seo';
import { EnterpriseLayout } from '../components/layouts/EnterpriseLayout';
import { PageHero } from '../components/ui/PageHero';
import { Card } from '../components/ui/Card';
import { ROUTES } from '../router';
import { parseChangelog } from '../utils/parseChangelog';
import changelogSource from '../packages/rendercheck/CHANGELOG.md?raw';

const CHANGELOG_URL = 'https://github.com/ParthibanRajasekaran/rendercheck/blob/main/packages/rendercheck/CHANGELOG.md';

/** How many of the newest releases the page lists. Older ones stay in the package changelog. */
const SHOWN = 4;

/** Renders `code` and **bold** spans of an item; everything else is plain text. */
function Inline({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('`') ? (
          <code key={i}>{p.slice(1, -1)}</code>
        ) : p.startsWith('**') ? (
          <strong key={i} className="text-foreground">
            {p.slice(2, -2)}
          </strong>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </>
  );
}

/**
 * Changelog: the releases of the package, read from packages/rendercheck/CHANGELOG.md when the site is
 * built. The package changelog is the source of truth; this page never has entries of its own.
 */
export default function Changelog() {
  const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://getrendercheck.com';
  const canonicalAbsolute = new URL(ROUTES.CHANGELOG, SITE_URL).toString();

  useSEO({
    title: 'RenderCheck changelog: releases of the SDK',
    description: 'The release notes of @rendercheck/sdk, read from the package changelog.',
    canonical: canonicalAbsolute,
  });

  const entries = parseChangelog(changelogSource).slice(0, SHOWN);

  return (
    <EnterpriseLayout breadcrumb={[{ label: 'Home', href: ROUTES.HOME }, { label: 'Changelog' }]}>
      <PageHero
        className="mb-12"
        eyebrow="Changelog"
        title="Changelog"
        lead={
          <>
            The release notes of <code>@rendercheck/sdk</code>. The package changelog is the source of truth; this page
            shows its newest releases.
          </>
        }
        actions={[{ label: 'Package changelog on GitHub', href: CHANGELOG_URL, external: true, variant: 'outline' }]}
      />

      <section id="changelog" className="max-w-prose space-y-8">
        {entries.map((entry) => (
          <article key={entry.version} data-changelog-entry={entry.version} className="border-t border-border pt-8">
            <h2 className="mb-1 mt-0 text-h2 text-foreground">{entry.version}</h2>
            {entry.date && <p className="mb-4 mt-0 text-small text-muted-foreground">{entry.date}</p>}
            {entry.sections.map((section) => (
              <div key={section.title} className="mb-4">
                <h3 className="mb-2 mt-0 text-h3 text-foreground">{section.title}</h3>
                <ul className="m-0 list-disc space-y-2 pl-5 text-body text-foreground/90">
                  {section.items.map((item, i) => (
                    <li key={i}>
                      <Inline text={item} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </article>
        ))}
      </section>

      <div className="mt-section max-w-prose">
        <Card title="Older releases">
          <p className="m-0">
            Showing the newest {entries.length} releases. Every release, with its date, is in the{' '}
            <a href={CHANGELOG_URL} target="_blank" rel="noopener noreferrer" className="text-signal underline underline-offset-2">
              package changelog
            </a>
            .
          </p>
        </Card>
      </div>
    </EnterpriseLayout>
  );
}
