import React from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../router';

/**
 * Footer: global footer with the claims row, four link columns, the support line and the legal notice.
 * - Columns: Product, Docs, Trust, Project, driven by getColumns()
 * - License, Contributing and Code of Conduct link to the files in the repository
 * - No personal social profile is linked
 * - Support says best effort through GitHub issues and promises no response time
 */
const REPO = 'https://github.com/ParthibanRajasekaran/rendercheck';
const FILE = (name: string) => `${REPO}/blob/main/${name}`;

type FooterLink = { label: string; to: string } | { label: string; href: string };

// A function, not a constant: router.tsx imports this file, so ROUTES is not defined yet at import time.
const getColumns = (): { title: string; links: FooterLink[] }[] => [
  {
    title: 'Product',
    links: [
      { label: 'Image to Text', to: ROUTES.IMAGE_TO_TEXT },
      { label: 'Redact an image', to: ROUTES.REDACT_IMAGE },
      { label: 'RenderCheck', to: ROUTES.RENDERCHECK },
      { label: 'Labs', to: ROUTES.LABS },
    ],
  },
  {
    title: 'Docs',
    links: [
      { label: 'Documentation', to: ROUTES.DEVELOPERS },
      { label: 'Provenance', to: ROUTES.PROVENANCE },
      { label: 'Playwright', to: ROUTES.PLAYWRIGHT_OCR_TESTING },
      { label: 'Cypress', to: ROUTES.CYPRESS_OCR_TESTING },
      { label: 'Verification debt', to: ROUTES.WHAT_IS_VERIFICATION_DEBT },
      { label: 'Changelog', to: ROUTES.CHANGELOG },
      { label: 'npm', href: 'https://www.npmjs.com/package/@rendercheck/sdk' },
    ],
  },
  {
    title: 'Trust',
    links: [
      { label: 'Security', to: ROUTES.SECURITY },
      { label: 'Vulnerability disclosure', to: `${ROUTES.SECURITY}#report` },
      { label: 'Privacy', to: ROUTES.PRIVACY_POLICY },
      { label: 'Terms', to: ROUTES.TERMS },
      { label: 'Support', href: `${REPO}/issues` },
    ],
  },
  {
    title: 'Project',
    links: [
      { label: 'About', to: ROUTES.ABOUT },
      { label: 'Contact', to: ROUTES.CONTACT },
      { label: 'GitHub', href: REPO },
      { label: 'License', href: FILE('LICENSE') },
      { label: 'Contributing', href: FILE('CONTRIBUTING.md') },
      { label: 'Code of Conduct', href: FILE('CODE_OF_CONDUCT.md') },
      { label: 'Evidence and research', href: `${REPO}/tree/main/docs/evidence` },
    ],
  },
];

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border/50 bg-background">
      {/* Trust signals: each is a claim the Security page explains and a test checks */}
      <div className="border-b border-border/30 py-4">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div data-footer-claims className="flex flex-wrap items-baseline justify-start gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <Link to={ROUTES.SECURITY} className="hover:text-foreground transition-colors">
              Images are read in your browser and never uploaded
            </Link>
            <span>No cookies</span>
            <span>No third-party scripts</span>
            <span>No signup required</span>
          </div>
        </div>
      </div>

      {/* Navigation grid */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4 lg:gap-8">
          {getColumns().map((col) => (
            <div key={col.title} data-footer-column>
              <h3 className="mb-4 mt-0 text-small font-semibold text-foreground">{col.title}</h3>
              <ul className="m-0 list-none space-y-2 p-0 text-small text-muted-foreground">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {'to' in l ? (
                      <Link to={l.to} className="hover:text-foreground transition-colors">
                        {l.label}
                      </Link>
                    ) : (
                      <a href={l.href} target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">
                        {l.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border/30 py-4 text-xs text-muted-foreground">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            © {currentYear} RenderCheck • <span className="text-muted-foreground">Developer Beta</span>
          </div>
          <p data-footer-support className="m-0 text-center sm:text-right">
            Support is best effort, through{' '}
            <a href={`${REPO}/issues`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
              GitHub issues
            </a>
            , with no fixed reply time.
          </p>
        </div>
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 mt-4">
          <p className="text-xs text-muted-foreground text-center sm:text-left">
            Playwright, Cypress, GitHub and Tesseract are trademarks of their respective owners. RenderCheck is independent and not affiliated with or endorsed by them.
          </p>
        </div>
      </div>
    </footer>
  );
}
