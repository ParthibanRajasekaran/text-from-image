import React from 'react';
import { motion, useMotionValue, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { CopyButton } from './ScrollKit';
import samples from '../../src/content/provenance-samples.json';
import { StatusBadge } from '../ui/StatusBadge';
import { ROUTES } from '../../router';

/**
 * Animated, synthetic demonstration: RenderCheck reads a rendered confirmation screen, finds the typo
 * the DOM test could not see, and fails the assertion. Purely illustrative, and labelled as such.
 */
function ScanDemo({ progress }: { progress: MotionValue<number> }) {
  // Used inside a half-width panel, so the rendered screen and the assertion are stacked, not side by side.
  const reduce = useReducedMotion();
  // Everything below is driven by scroll position (0 to 1), not by time.
  const scanTop = useTransform(progress, [0.15, 0.65], ['-20%', '100%']);
  const scanOpacity = useTransform(progress, [0.1, 0.15, 0.65, 0.7], [0, 1, 1, 0]);
  const boxOpacity = useTransform(progress, [0.6, 0.75], [0, 1]);
  const verdictOpacity = useTransform(progress, [0.55, 0.8], [0, 1]);
  const verdictY = useTransform(progress, [0.55, 0.8], [24, 0]);
  const verdictX = useTransform(progress, [0.4, 0.85], [40, 0]);

  return (
    <div className="relative mx-auto w-full">
      <div className="relative overflow-hidden rounded-2xl border border-border bg-surface">
        {/* window chrome */}
        <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-border" />
          <span className="h-2.5 w-2.5 rounded-full bg-border" />
          <span className="h-2.5 w-2.5 rounded-full bg-border" />
          <span className="ml-3 truncate font-mono text-xs text-muted-foreground">
            checkout.spec.ts &middot; rendercheck
          </span>
        </div>

        <div className="grid gap-0">
          {/* left: the rendered screen under test */}
          <div className="relative border-b border-border/60 p-6 sm:p-8 lg:p-5 2xl:p-8 tall:p-10 xtall:p-12">
            <p className="mb-4 font-mono text-eyebrow uppercase tracking-widest text-muted-foreground">
              Rendered screen
            </p>
            <div className="relative overflow-hidden rounded-xl border border-border/60 bg-background/70 p-6 tall:p-8 xtall:p-10">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-foreground text-background">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                  <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <p className="relative inline-block font-display text-2xl font-semibold tracking-tight tall:text-3xl xtall:text-4xl">
                Payment succesful
                {/* detection box around the misspelt word */}
                <motion.span
                  aria-hidden="true"
                  className="absolute -inset-x-1.5 -inset-y-1 rounded-md border-2 border-rose-400"
                  style={{ opacity: boxOpacity }}
                />
              </p>
              <p className="mt-2 text-sm text-muted-foreground tall:text-base">Order 48213 &middot; confirmation sent</p>
              <div className="mt-5 h-9 w-32 rounded-lg bg-primary/90 tall:mt-7 tall:h-11 tall:w-40 xtall:h-12 xtall:w-44" />

              {/* scan line */}
              {!reduce && (
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 h-16 bg-foreground/[0.12] dark:bg-foreground/[0.07]"
                  style={{ top: scanTop, opacity: scanOpacity, borderBottom: '2px solid hsl(var(--text))' }}
                />
              )}
            </div>
          </div>

          {/* right: the assertion and its verdict */}
          <div className="p-6 sm:p-8 lg:p-6">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-mono text-eyebrow uppercase tracking-widest text-muted-foreground">Assertion</p>
              <CopyButton text={"await expect(page).toShowText('Payment successful');"} />
            </div>
            {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users must be able to scroll long code */}
            <pre tabIndex={0} aria-label="Code example" className="overflow-x-auto rounded-xl border border-code-border bg-code-bg p-4 font-mono text-code leading-6 text-code-text lg:px-3 lg:text-eyebrow 2xl:px-4 2xl:text-code">
              <code>
                <span className="text-code-text/70">await</span> expect(page)
                {'\n'}  .<span className="text-white">toShowText</span>(
                <span className="text-code-text/70">'Payment successful'</span>);
              </code>
            </pre>

            <motion.div
              className="mt-4 rounded-xl border border-rose-400/40 bg-rose-400/10 p-4"
              style={{ opacity: verdictOpacity, x: verdictX, y: verdictY }}
            >
              <p className="font-mono text-sm font-semibold text-red-700 dark:text-red-300">FAIL &middot; text mismatch</p>
              <dl className="mt-2 space-y-1 font-mono text-xs text-foreground/80">
                <div className="flex gap-2"><dt className="w-16 text-muted-foreground">expected</dt><dd>Payment successful</dd></div>
                <div className="flex gap-2"><dt className="w-16 text-muted-foreground">read</dt><dd>Payment succesful</dd></div>
              </dl>
            </motion.div>
            <p className="mt-4 text-xs text-muted-foreground">
              Synthetic example. The DOM says the right string; the pixels do not.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The first lines of the sample provenance report: outcome, summary, conclusive and the first signal. */
const REPORT_LINES = (() => {
  const lines = samples.read.text.split('\n');
  return lines.slice(0, lines.findIndex((l) => l.startsWith('signals:')) + 2);
})();
const SCHEMAS_URL = 'https://github.com/ParthibanRajasekaran/rendercheck/tree/main/packages/rendercheck/schemas';

/** The same report the Provenance page shows, from a real run of the command. */
function ProvenanceProof() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-border" />
        <span className="h-2.5 w-2.5 rounded-full bg-border" />
        <span className="h-2.5 w-2.5 rounded-full bg-border" />
        <span className="ml-3 truncate font-mono text-xs text-muted-foreground">photo.png &middot; provenance report</span>
      </div>
      <div className="p-6 sm:p-8 lg:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="font-mono text-eyebrow uppercase tracking-widest text-muted-foreground">File metadata</p>
          <CopyButton text={samples.read.command} label="Copy the provenance command" />
        </div>
        <p className="mb-3 font-mono text-xs text-muted-foreground">
          <span className="select-none">$ </span>{samples.read.command}
        </p>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users must be able to scroll long output */}
        <pre data-sample tabIndex={0} aria-label="Provenance report" className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-code-border bg-code-bg p-4 font-mono text-code leading-6 text-code-text lg:px-3 lg:text-eyebrow 2xl:px-4 2xl:text-code">
          {REPORT_LINES.join('\n')}
        </pre>
        <p className="mt-4 text-xs text-muted-foreground">
          Output of a real run on a generated test image. The file claims AI involvement, and that claim is unsigned, so the
          report says <code className="font-mono">conclusive: false</code>. The JSON form follows a published{' '}
          <a href={SCHEMAS_URL} className="underline underline-offset-2 hover:text-foreground">JSON Schema</a>.
        </p>
      </div>
    </div>
  );
}

/**
 * Copy and the two calls to action first, then the two proofs side by side from lg up: a failing text
 * assertion (the scan plays with scroll position, or shows its finished state under reduced motion) and
 * a real provenance report. Below lg they stack in normal flow, with no scroll hijacking.
 */
export function HeroStage() {
  const reduce = useReducedMotion();
  const proofsRef = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: proofsRef, offset: ['start 85%', 'end 45%'] });
  const done = useMotionValue(1);
  const command = samples.read.command;

  return (
    <section data-hero className="relative isolate overflow-x-clip">
      {/* backdrop: a hairline grid that fades out, nothing else */}
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div
          className="absolute inset-0 opacity-[0.045] dark:opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(hsl(var(--text)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--text)) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
            maskImage: 'radial-gradient(ellipse 70% 60% at 50% 30%, #000 30%, transparent 75%)',
            WebkitMaskImage: 'radial-gradient(ellipse 70% 60% at 50% 30%, #000 30%, transparent 75%)',
          }}
        />
      </div>

      <div className="container mx-auto px-4 pb-20 pt-20 sm:px-6 sm:pt-28 lg:px-8 lg:pb-28 lg:pt-24">
        <div data-hero-copy className="mx-auto max-w-3xl min-w-0 space-y-8 text-center">
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
            <StatusBadge variant="developer-beta" label="Developer Beta" size="md" />
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="font-display text-5xl font-semibold leading-[1.04] tracking-[-0.04em] sm:text-6xl lg:text-display xl:text-[4.25rem] [text-wrap:balance]"
          >
            Check what AI ships
          </motion.h1>

          <motion.p
            data-hero-lead
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mx-auto max-w-2xl text-lg leading-relaxed tracking-[-0.01em] text-muted-foreground sm:text-xl"
          >
            RenderCheck reads what your UI shows and what an image file claims, on your machine, and says plainly what it cannot tell you.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28 }}
            className="flex flex-col justify-center gap-4 pt-2 sm:flex-row"
          >
            <a
              data-cta
              href={ROUTES.DEVELOPERS}
              className="inline-flex h-12 items-center justify-center rounded-full bg-signal px-8 text-body font-medium text-signal-foreground transition duration-150 hover:opacity-85 active:scale-[0.98]"
            >
              Read the docs
            </a>
            <a
              data-cta
              href="#try-the-cli"
              className="inline-flex h-12 items-center justify-center rounded-full border border-border px-8 text-body font-medium transition duration-150 hover:bg-foreground/[0.04] active:scale-[0.98]"
            >
              Try the CLI
            </a>
          </motion.div>

          <motion.div
            id="try-the-cli"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            data-hero-terminal className="mx-auto w-full max-w-xl scroll-mt-24 overflow-hidden rounded-xl border border-code-border bg-code-bg text-left font-mono text-sm text-code-text"
          >
            <div className="flex items-center gap-1.5 border-b border-code-border px-3.5 py-2.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
              <span className="ml-3 text-eyebrow text-code-text/70">terminal</span>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <span className="min-w-0 break-all"><span className="select-none text-code-text/70">$ </span>{command}</span>
              <CopyButton text={command} label="Copy the CLI command" tone="dark" />
            </div>
          </motion.div>

          <p className="text-sm text-muted-foreground">
            Works with <span className="text-foreground">Playwright</span>, <span className="text-foreground">Cypress</span> and{' '}
            <span className="text-foreground">GitHub Actions</span>
          </p>
        </div>

        <div ref={proofsRef} className="mt-14 grid min-w-0 items-start gap-6 lg:mt-20 lg:grid-cols-2">
          <div data-proof="assertion" className="min-w-0">
            <ScanDemo progress={reduce ? done : scrollYProgress} />
          </div>
          <div data-proof="provenance" className="min-w-0">
            <ProvenanceProof />
          </div>
        </div>
      </div>
    </section>
  );
}
