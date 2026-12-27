import React from 'react';
import { useSEO } from '../src/seo';
import { EnterpriseLayout } from '../components/layouts/EnterpriseLayout';
import { PageHero } from '../components/ui/PageHero';
import { Card } from '../components/ui/Card';
import { ROUTES } from '../router';

/**
 * Case Studies: hidden. The route stays so it can be restored by changing content only, but it is
 * marked noindex, left out of the sitemap, the header and the footer, and names no third party.
 * A case study goes back on this page only when the team it describes has agreed to it in writing.
 */
export default function CaseStudies() {
  const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://getrendercheck.com';
  const canonicalAbsolute = new URL('/case-studies', SITE_URL).toString();

  useSEO({
    title: 'RenderCheck case studies',
    description: 'No case studies are published yet.',
    canonical: canonicalAbsolute,
    noindex: true,
  });

  return (
    <EnterpriseLayout compact breadcrumb={[{ label: 'Home', href: ROUTES.HOME }, { label: 'Case studies' }]}>
      <PageHero
        eyebrow="Case studies"
        title="No case studies yet"
        lead="RenderCheck is in developer beta. A case study appears here only after the team it describes has agreed to it."
        actions={[{ label: 'Read the developer docs', href: ROUTES.DEVELOPERS }]}
      />
      <div className="mt-section max-w-prose">
        <Card title="Using it in a project?">
          <p className="m-0">
            Tell us what worked and what did not through a GitHub issue on the repository. Nothing about your project is
            published without your agreement.
          </p>
        </Card>
      </div>
    </EnterpriseLayout>
  );
}
