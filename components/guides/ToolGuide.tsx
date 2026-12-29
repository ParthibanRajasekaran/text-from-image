import React from 'react';
import { Link } from 'react-router-dom';
import { SEO } from '../SEO';
import { FAQSchema } from '../FAQSchema';
import { GuideLayout } from '../../src/layouts/GuideLayout';
import { ROUTES } from '../../router';

export interface ToolGuideProps {
  /** Route of this guide, for the canonical URL and the breadcrumb. */
  path: string;
  /** Page heading and breadcrumb name. */
  title: string;
  metaTitle: string;
  metaDescription: string;
  /** One sentence under the heading that says what the page does and does not give you. */
  lead: string;
  steps: string[];
  /** What this guide cannot do, stated plainly. */
  notes: string[];
  faqs: { question: string; answer: string }[];
}

const SITE_URL = (import.meta.env?.VITE_SITE_URL as string | undefined) ?? 'https://getrendercheck.com';

/**
 * A short, accurate guide for the free image to text tool. Every statement here describes what the tool at
 * /image-to-text does today: it reads text from one image in the browser, English only, and gives plain text
 * to copy or download as a .txt file. It does not make Word files, spreadsheets or tables.
 */
export function ToolGuide({ path, title, metaTitle, metaDescription, lead, steps, notes, faqs }: ToolGuideProps) {
  const canonical = new URL(path, SITE_URL).toString();
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: title, item: canonical },
    ],
  };
  return (
    <>
      <SEO title={metaTitle} description={metaDescription} canonical={canonical} jsonLd={[breadcrumb]} />
      <FAQSchema faqs={faqs} />
      <GuideLayout title={title} description={lead}>
        <section className="mb-8">
          <h2 className="text-h2 mb-3">How to do it</h2>
          <ol className="ml-6 list-decimal space-y-2">
            {steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="mt-6">
            <Link
              to={ROUTES.IMAGE_TO_TEXT}
              className="inline-flex min-h-11 items-center rounded-full bg-primary px-6 font-medium text-primary-foreground hover:opacity-85"
            >
              Open the image to text tool
            </Link>
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-h2 mb-3">What to expect</h2>
          <ul className="ml-6 list-disc space-y-2">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <p className="mt-4">
            The text is read by Tesseract.js running in your browser, and the image is not uploaded. The{' '}
            <Link to={ROUTES.SECURITY} className="text-link underline underline-offset-2">Security page</Link> shows how to check that yourself.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-h2 mb-3">Questions</h2>
          <dl className="space-y-4">
            {faqs.map((f) => (
              <div key={f.question}>
                <dt className="font-semibold">{f.question}</dt>
                <dd className="mt-1 text-foreground/90">{f.answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mb-4 rounded-xl border border-border p-5">
          <h2 className="text-h3 mb-2">Checking text in a test instead?</h2>
          <p>
            RenderCheck asserts what a screen shows in Playwright and Cypress, with a command line and an MCP server.{' '}
            <Link to={ROUTES.DEVELOPERS} className="text-link underline underline-offset-2">Read the developer docs</Link>.
          </p>
        </section>
      </GuideLayout>
    </>
  );
}

export const COMMON_LIMITS = [
  'It reads one image at a time and gives plain text. Layout, fonts and images are not kept.',
  'English text works best. Printed text is read far more reliably than handwriting.',
  'A clear, high resolution image gives the best result. Accuracy is not guaranteed, so check the text.',
];
