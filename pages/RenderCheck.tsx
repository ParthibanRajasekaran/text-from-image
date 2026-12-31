import React, { Suspense } from 'react';
import { useSEO } from '../src/seo';
import { EnterpriseLayout } from '../components/layouts/EnterpriseLayout';
import { ScrollNav } from '../components/ui/ScrollNav';
import { PageHero } from '../components/ui/PageHero';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ROUTES } from '../router';

// Loaded on demand: the demo pulls in the OCR client and analysis code.
const HeroDemo = React.lazy(() => import('../components/HeroDemo'));

const sections = [
  { id: 'problem', label: 'The Problem' },
  { id: 'solution', label: 'How It Works' },
  { id: 'use-cases', label: 'Use Cases' },
  { id: 'comparison', label: 'vs Other Approaches' },
  { id: 'limitations', label: 'Limitations' },
];

export default function RenderCheck() {
  const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://getrendercheck.com';
  const canonicalAbsolute = new URL('/rendercheck', SITE_URL).toString();

  useSEO({
    title: 'RenderCheck: Verify Rendered UI Text in Playwright & Cypress',
    description: 'RenderCheck: OCR-based verification for AI-generated UI. Catch bugs where DOM tests pass but visible text is wrong. Works with Playwright, Cypress, and any E2E tool.',
    canonical: canonicalAbsolute,
  });

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'RenderCheck',
    description: 'OCR-based verification for AI-generated UI',
    url: canonicalAbsolute,
    operatingSystem: 'Any',
    applicationCategory: 'DeveloperApplication',
  };

  return (
    <EnterpriseLayout
      sidebar={<ScrollNav sections={sections} />}
      breadcrumb={[
        { label: 'Home', href: ROUTES.HOME },
        { label: 'RenderCheck' },
      ]}
      jsonLd={jsonLd}
    >
      <PageHero
        className="mb-12"
        eyebrow="Overview"
        title="RenderCheck"
        lead="Verify what users actually see in AI-generated UI."
        actions={[
          { label: 'Install and quick start', href: `${ROUTES.DEVELOPERS}#install` },
          { label: 'API reference', href: `${ROUTES.DEVELOPERS}#reference`, variant: 'outline' },
        ]}
      />

      <Suspense fallback={<div className="mb-12 h-64 rounded-card border border-code-border bg-code-bg" aria-hidden="true" />}>
        <HeroDemo className="mb-12" />
      </Suspense>

      <div className="space-y-section">
        {/* Problem */}
        <section id="problem" className="border-t border-border pt-12 scroll-mt-24">
          <h2 className="text-h2 text-foreground mb-6">The Problem</h2>
          <div className="space-y-4">
            <p className="text-foreground/90">
              AI coding tools generate UI fast. But your tests pass while users see:
            </p>
            <ul className="list-disc list-inside space-y-2 text-foreground/90 ml-2">
              <li>Wrong currency ($ vs £)</li>
              <li>Broken confirmations (missing order numbers)</li>
              <li>Invisible text (white on white)</li>
              <li>Truncated messages</li>
              <li>Localisation failures (date formats, translated text)</li>
            </ul>
            <p className="text-foreground/90 font-medium">
              DOM tests pass. DOM is correct. Logic is correct. But visible text is wrong.
            </p>
          </div>
        </section>

        {/* How It Works */}
        <section id="solution" className="border-t border-border pt-12 scroll-mt-24">
          <h2 className="text-h2 text-foreground mb-6">How RenderCheck Works</h2>
          <p className="text-foreground/90 mb-4">
            RenderCheck compares rendered-output text against your expectations in Playwright and Cypress tests.
          </p>
          <ol className="space-y-3 text-foreground/90">
            <li>
              <strong>1. Take a screenshot</strong>: the matcher captures the page, or you pass a screenshot you already have
            </li>
            <li>
              <strong>2. Assert with <code>toShowText</code></strong>: RenderCheck reads the screenshot locally and compares it with the expected text
            </li>
            <li>
              <strong>3. Get results</strong>: the assertion passes, or fails with what OCR read and how it differs
            </li>
          </ol>
        </section>

        {/* Use Cases */}
        <section id="use-cases" className="border-t border-border pt-12 scroll-mt-24">
          <h2 className="text-h2 text-foreground mb-6">Use Cases</h2>
          <div className="space-y-4">
            <Card className="p-4">
              <h3 className="mb-2 mt-0 text-h3 text-foreground">AI-Generated UI</h3>
              <p className="text-small text-foreground/90">
                Verify that AI coding assistants generated the correct UI. Catch when LLMs hallucinate button labels or missing copy.
              </p>
            </Card>

            <Card className="p-4">
              <h3 className="mb-2 mt-0 text-h3 text-foreground">Localisation Testing</h3>
              <p className="text-small text-foreground/90">
                Verify translated text, locale-specific formatting (dates, currency, numbers), and RTL layout.
              </p>
            </Card>

            <Card className="p-4">
              <h3 className="mb-2 mt-0 text-h3 text-foreground">Critical Confirmations</h3>
              <p className="text-small text-foreground/90">
                Ensure order numbers, payment confirmations, and legal disclaimers appear correctly after state changes.
              </p>
            </Card>

            <Card className="p-4">
              <h3 className="mb-2 mt-0 text-h3 text-foreground">Generated Documents</h3>
              <p className="text-small text-foreground/90">
                Verify PDFs, invoices, and dynamic reports render correctly before sending to users.
              </p>
            </Card>
          </div>
        </section>

        {/* Comparison */}
        <section id="comparison" className="border-t border-border pt-12 scroll-mt-24">
          <h2 className="text-h2 text-foreground mb-6">vs Other Approaches</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-small border-collapse">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Approach</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Verifies</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Limitation</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 text-foreground">DOM assertions</td>
                  <td className="py-3 px-4 text-foreground/90">Page structure, text nodes</td>
                  <td className="py-3 px-4 text-foreground/80">Can miss rendered visual issues</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 text-foreground">Screenshot diffing</td>
                  <td className="py-3 px-4 text-foreground/90">Pixel changes</td>
                  <td className="py-3 px-4 text-foreground/80">Noisy, doesn't parse text meaning</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-3 px-4 text-foreground">Manual review</td>
                  <td className="py-3 px-4 text-foreground/90">Human judgment</td>
                  <td className="py-3 px-4 text-foreground/80">Slow, inconsistent</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-semibold text-foreground">RenderCheck</td>
                  <td className="py-3 px-4 text-foreground/90">Visible text in screenshots</td>
                  <td className="py-3 px-4 text-foreground/80">OCR accuracy depends on image quality</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Limitations */}
        <section id="limitations" className="border-t border-border pt-12 scroll-mt-24">
          <h2 className="text-h2 text-foreground mb-6">Limitations</h2>
          <div className="space-y-3">
            <p className="text-foreground/90">
              <strong>Verifies visible text, and its contrast.</strong> Does not check layout or spacing.
            </p>
            <p className="text-foreground/90">
              <strong>OCR accuracy depends on image quality.</strong> High-contrast, clear text yields best results.
            </p>
            <p className="text-foreground/90">
              <strong>Not a replacement for visual regression testing.</strong> Use alongside tools like Percy or Chromatic for visual assertions.
            </p>
          </div>
        </section>

        {/* CTA */}
        {/* Beyond the test runner */}
        <section id="beyond" className="border-t border-border pt-12 scroll-mt-24">
          <h2 className="text-h2 text-foreground mb-6">Beyond the test runner</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="p-4">
              <h3 className="mb-2 mt-0 text-h3 text-foreground">Command line</h3>
              <p className="m-0 text-small text-muted-foreground">
                <code>verify</code> and <code>read</code> check any screenshot from a shell or a CI job, with exit code 0 for a pass,
                1 for a failed assertion and 2 for an error.
              </p>
            </Card>
            <Card className="p-4">
              <h3 className="mb-2 mt-0 text-h3 text-foreground">MCP server</h3>
              <p className="m-0 text-small text-muted-foreground">
                Four tools let a coding agent check what a UI shows and what an image claims, locally. Text read from an
                image is marked as untrusted data.
              </p>
            </Card>
            <Card className="p-4">
              <h3 className="mb-2 mt-0 text-h3 text-foreground">Image provenance</h3>
              <p className="m-0 text-small text-muted-foreground">
                Reads the metadata an image file carries, offline, with four outcomes and no verdict. Metadata only: it
                never says an image is not AI.{' '}
                <a className="text-link underline underline-offset-2" href="/provenance">See the provenance reader</a>.
              </p>
            </Card>
          </div>
        </section>

        <section className="border-t border-border pt-12">
          <Card title="Ready to verify rendered UI?" className="p-8 text-center">
            <p className="mb-6 mt-0">Install steps, the quick start and the full reference are in the developer docs. No account and no API key.</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button href={ROUTES.DEVELOPERS} variant="solid" size="md" className="min-h-11">
                Read the developer docs
              </Button>
              <Button href={ROUTES.PROVENANCE} variant="outline" size="md" className="min-h-11">
                Read the provenance docs
              </Button>
            </div>
          </Card>
        </section>
      </div>
    </EnterpriseLayout>
  );
}
