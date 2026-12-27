import React from 'react';
import { useSEO } from '../src/seo';
import { EnterpriseLayout } from '../components/layouts/EnterpriseLayout';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ROUTES } from '../router';

/** The install section of the developer docs, where this page used to answer "how do I get it". */
const INSTALL_HREF = `${ROUTES.DEVELOPERS}#install`;

/**
 * Access: a notice page. There is no hosted API, no key and no account, so the old "request access"
 * page is gone. The site is static and cannot send a server redirect, so this client route says where
 * the content went and links to it. It is not indexed and not in the sitemap; the docs are.
 */
export default function Access() {
  const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://getrendercheck.com';
  const target = new URL(ROUTES.DEVELOPERS, SITE_URL).toString();

  useSEO({
    title: 'Access has moved: install RenderCheck from the docs',
    description: 'RenderCheck needs no account and no API key. The install steps are in the developer documentation.',
    canonical: target,
    noindex: true,
  });

  return (
    <EnterpriseLayout compact breadcrumb={[{ label: 'Home', href: ROUTES.HOME }, { label: 'Access' }]}>
      <section className="max-w-prose">
        <p className="mb-3 text-eyebrow uppercase text-muted-foreground">Moved</p>
        <h1 className="mb-4 mt-0 text-h1 text-foreground md:text-display">Get RenderCheck</h1>
        <div data-redirect-notice role="status" className="mb-8">
          <Card>
            <p className="m-0 text-foreground">
              Access has moved. There is nothing to sign up for: no account, no API key and no upload. The install steps
              are in the developer docs.
            </p>
          </Card>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button href={INSTALL_HREF} variant="solid" size="md" className="min-h-11">
            Go to Install in the docs
          </Button>
          <Button href={ROUTES.HOME} variant="outline" size="md" className="min-h-11">
            Try the browser tool
          </Button>
        </div>
      </section>
    </EnterpriseLayout>
  );
}
