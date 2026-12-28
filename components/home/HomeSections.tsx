import React from 'react';
import { motion } from 'framer-motion';
import { reveal } from '../ui/reveal';
import { StatusBadge } from '../ui/StatusBadge';
import { ROUTES } from '../../router';
import { CopyButton } from './ScrollKit';

export function SectionHeading({ eyebrow, title, lead }: { eyebrow: string; title: string; lead?: string }) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center">
      <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">{eyebrow}</p>
      <h2 className="font-display text-3xl font-semibold tracking-[-0.04em] sm:text-4xl lg:text-5xl">{title}</h2>
      {lead && <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{lead}</p>}
    </div>
  );
}

/** One cell of a hairline grid: flat surface, no shadow, subtle contrast change on hover when it is a link. */
export function SpotlightCard({
  children,
  className = '',
  href,
}: {
  children: React.ReactNode;
  className?: string;
  href?: string;
}) {
  const base = `group relative block bg-surface p-6 transition-colors duration-150 sm:p-10 ${href ? 'hover:bg-background' : ''} ${className}`;
  return href ? (
    <a href={href} className={base}>
      {children}
    </a>
  ) : (
    <div className={base}>{children}</div>
  );
}

const REPO = 'https://github.com/ParthibanRajasekaran/rendercheck';
const PACKAGE_DIR = `${REPO}/tree/main/packages/rendercheck`;

/** What the package gives a pipeline. Every flag, exit code, tool name and file named here exists in packages/rendercheck. */
export function PipelinesSection() {
  const items = [
    {
      title: 'A CI gate you control',
      body: (
        <>
          For the provenance commands: exit code 0 means a report was produced, exit code 1 only when you ask for it with{' '}
          <code className="font-mono">--fail-on</code>, and exit code 2 means an invalid file or a tool error.
        </>
      ),
    },
    {
      title: 'An MCP server',
      body: (
        <>
          Agents call <code className="font-mono">verify_text</code>, <code className="font-mono">read_text</code>,{' '}
          <code className="font-mono">check_provenance</code> and <code className="font-mono">compare_provenance</code> over stdio.
        </>
      ),
    },
    {
      title: 'JSON Schemas',
      body: 'Published JSON Schemas for the provenance report, the comparison and the folder comparison, so you can validate output in your own pipeline.',
    },
    {
      title: 'A stability policy',
      body: 'A written policy for the provenance commands and tools: JSON fields, exit codes, flags and MCP tool names, so you know what a release can change.',
      href: `${PACKAGE_DIR}/STABILITY.md`,
    },
  ];
  return (
    <section aria-label="Built for pipelines" className="container mx-auto px-4 pb-24 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow="Pipelines"
        title="Built for pipelines"
        lead="Run it in a test, a CI job or an agent. Everything runs on your machine, and the output is stable enough to build on."
      />
      <motion.ul {...reveal} className="mx-auto grid max-w-6xl gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {items.map((i) => (
          <li key={i.title} className="bg-surface p-6">
            <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">{i.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{i.body}</p>
            {i.href && (
              <p className="mt-3 text-sm">
                <a href={i.href} className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-2">Read the policy</a>
              </p>
            )}
          </li>
        ))}
      </motion.ul>
      <p className="mx-auto mt-6 flex max-w-6xl flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-medium">
        <a href={ROUTES.DEVELOPERS} className="inline-flex min-h-11 items-center underline underline-offset-2">Read the developer docs</a>
        <a href={ROUTES.PROVENANCE} className="inline-flex min-h-11 items-center underline underline-offset-2">See the provenance reader</a>
      </p>
    </section>
  );
}

/** Four facts, each with a place to check it. No numbers about usage, no logos. */
export function ProofSection() {
  const items = [
    { title: 'Signed build attestation', note: 'Current npm releases are published from CI with a signed provenance statement.', label: 'View the package on npm', href: 'https://www.npmjs.com/package/@rendercheck/sdk' },
    { title: 'MIT licence', note: 'Read, fork and run every line.', label: 'Read the licence', href: `${REPO}/blob/main/LICENSE` },
    { title: 'Published JSON Schemas', note: 'Draft 2020-12 schemas ship in the package.', label: 'Open the schemas', href: `${PACKAGE_DIR}/schemas` },
    { title: 'No network calls from the SDK', note: 'The SDK, command line and MCP server read files and screenshots locally and never send them anywhere. The command line and MCP server keep a usage log on your machine only, which you can turn off. The architecture page maps each claim to its test.', label: 'See the architecture', href: `${REPO}/blob/main/docs/ARCHITECTURE.md` },
  ];
  return (
    <section aria-label="Proof you can check" className="container mx-auto px-4 pb-24 sm:px-6 lg:px-8">
      <SectionHeading eyebrow="Proof" title="Proof you can check" lead="Each of these has a link. Open it and see for yourself." />
      <motion.ul {...reveal} className="mx-auto grid max-w-6xl gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {items.map((i) => (
          <li key={i.title} data-proof-item className="bg-surface p-6">
            <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">{i.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{i.note}</p>
            <p className="mt-3 text-sm">
              <a href={i.href} className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-2">{i.label}</a>
            </p>
          </li>
        ))}
      </motion.ul>
    </section>
  );
}

/** The provenance limits in the product's own words. Quoted negations live here, so the wording test skips [data-limits]. */
export function LimitsStrip() {
  const limits = [
    'It reads metadata only. It reads what a file already carries.',
    'It has no pixel classifier.',
    'It has no signature validation. C2PA manifests are read, not trusted.',
    'It never says an image is not AI. A missing claim is not evidence.',
    'It reports one of four outcomes: ai_claim_in_metadata, metadata_without_ai_claim, no_provenance_found or invalid.',
    'Every report says conclusive: false.',
  ];
  return (
    <section aria-labelledby="limits-heading" className="container mx-auto px-4 pb-24 sm:px-6 lg:px-8">
      <div data-limits className="mx-auto max-w-4xl rounded-2xl border border-border bg-surface p-6 sm:p-10">
        <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">Honest limits</p>
        <h2 id="limits-heading" className="font-display text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">What it will not claim</h2>
        <ul className="mt-6 space-y-3 text-base leading-relaxed text-muted-foreground">
          {limits.map((l) => (
            <li key={l} className="flex gap-3">
              <span aria-hidden="true" className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-foreground/50" />
              <span>{l}</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm">
          <a href={ROUTES.PROVENANCE} className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-2">Read how the provenance reader decides</a>
        </p>
      </div>
    </section>
  );
}

const PLAYWRIGHT_SNIPPET = `import { expect } from '@rendercheck/sdk/playwright';

test('order confirmation', async ({ page }) => {
  await page.goto('/checkout/done');
  await expect(page).toShowText('Order 48213');
});`;

export function BentoGrid() {
  return (
    <section className="container mx-auto px-4 pb-24 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow="What you get"
        title="Built like infrastructure, not a demo"
        lead="Assert on pixels from Playwright or Cypress, read what image files claim, and keep every byte on your machine."
      />
      <motion.div {...reveal} className="mx-auto grid max-w-6xl gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-3">
        <SpotlightCard className="md:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">Assert on what users see</h3>
            <StatusBadge variant="developer-beta" size="sm" />
          </div>
          <p className="mb-5 text-sm text-muted-foreground">
            A <code className="font-mono">toShowText</code> matcher for Playwright and Cypress. Failures show expected text,
            what was read, OCR confidence and a diff.
          </p>
          <div className="mb-2 flex justify-end"><CopyButton text={PLAYWRIGHT_SNIPPET} /></div>
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users must be able to scroll long code */}
          <pre tabIndex={0} aria-label="Code example" className="overflow-x-auto rounded-xl border border-code-border bg-code-bg p-4 font-mono text-code leading-6 text-code-text">
            <code>{PLAYWRIGHT_SNIPPET}</code>
          </pre>
        </SpotlightCard>

        <SpotlightCard href={ROUTES.PROVENANCE}>
          <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">Read what a file claims</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            C2PA manifests, XMP and IPTC fields and generator text in PNG files, read offline, with an honest outcome and no verdict.
          </p>
          <p className="mt-6 text-sm font-medium text-foreground">See the provenance reader &rarr;</p>
        </SpotlightCard>

        <SpotlightCard href={ROUTES.SECURITY}>
          <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">Local by construction</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            The SDK, command line and MCP server make no network requests. The OCR engine and English data ship in the package.
          </p>
          <div aria-hidden="true" className="mt-6 flex items-center gap-2 font-mono text-eyebrow">
            <span className="rounded-md border border-border px-2 py-1">image</span>
            <span className="h-px flex-1 bg-foreground/30" />
            <span className="rounded-md border border-foreground/60 px-2 py-1">OCR in process</span>
            <span aria-hidden="true" className="text-destructive-text">&#x2715;</span>
            <span className="rounded-md border border-dashed border-border px-2 py-1 text-muted-foreground">network</span>
          </div>
          <p className="mt-6 text-sm font-medium text-foreground">See what is in place &rarr;</p>
        </SpotlightCard>

        <SpotlightCard href={ROUTES.AI_UI_BUG_GALLERY}>
          <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">Bugs DOM tests miss</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Worked examples of wrong currency, truncated copy and invisible text, with the assertion that catches each.
          </p>
          <p className="mt-6 text-sm font-medium text-foreground">Browse the gallery &rarr;</p>
        </SpotlightCard>

        <SpotlightCard href={ROUTES.VERIFY_DEBT_SCORE}>
          <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">Verification Debt Score</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            A short self-assessment of how much AI-generated UI your team ships without checking what renders.
          </p>
          <p className="mt-6 text-sm font-medium text-foreground">Take the score &rarr;</p>
        </SpotlightCard>
      </motion.div>
    </section>
  );
}

export function WorkflowSteps() {
  const steps = [
    { n: '01', t: 'Import expect', d: "From '@rendercheck/sdk/playwright'" },
    { n: '02', t: 'Assert what users see', d: 'await expect(page).toShowText("Total: $14.00")' },
    { n: '03', t: 'OCR runs on your machine', d: 'The screenshot is read locally. Nothing is uploaded' },
    { n: '04', t: 'Get a clear failure', d: 'Expected vs read text, OCR confidence and a diff' },
  ];
  return (
    <section className="container mx-auto px-4 pb-24 sm:px-6 lg:px-8">
      <SectionHeading eyebrow="Workflow" title="Four lines from install to red build" />
      <ol className="relative mx-auto grid max-w-6xl gap-4 md:grid-cols-4">
        {steps.map((s, i) => (
          <motion.li
            key={s.n}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ delay: i * 0.08 }}
            className="relative rounded-2xl border border-border bg-surface p-6"
          >
            <span className="font-display text-3xl font-semibold tracking-[-0.04em] text-muted-foreground">
              {s.n}
            </span>
            <h3 className="mt-3 font-semibold">{s.t}</h3>
            <p className="mt-2 break-words font-mono text-xs leading-relaxed text-muted-foreground">{s.d}</p>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
