import React from 'react';
import { useSEO } from '../src/seo';
import { EnterpriseLayout } from '../components/layouts/EnterpriseLayout';
import { ScrollNav } from '../components/ui/ScrollNav';
import { OnThisPage } from '../components/ui/OnThisPage';
import { CodeBlock } from '../components/ui/CodeBlock';
import { PageHero } from '../components/ui/PageHero';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { MetadataLossDiagram, SurfacesDiagram, TrustBoundaryDiagram } from '../components/provenance/ProvenanceDiagrams';
import { RENDERCHECK_VERSION } from '../src/version';
import { ROUTES } from '../router';
import samples from '../src/content/provenance-samples.json';

const COMMANDS = `# read what an image's own metadata claims about AI
npx @rendercheck/sdk provenance photo.png
# the same report as JSON, for a script or an agent
npx @rendercheck/sdk provenance photo.png --json
# did the AI claim in the original survive processing?
npx @rendercheck/sdk provenance diff original.png processed.png
# exit 1 when the claim is lost (a gate you choose)
npx @rendercheck/sdk provenance diff original.png processed.png --fail-on lost`;

const MCP_CONFIG = `{
  "mcpServers": {
    "rendercheck": { "command": "npx", "args": ["-y", "@rendercheck/sdk", "mcp"] }
  }
}`;

const LIBRARY = `import { readFileSync } from 'node:fs';
import { checkProvenance } from '@rendercheck/sdk/provenance';

const report = checkProvenance(readFileSync('photo.png'));
console.log(report.outcome, report.conclusive);`;

const REPO_README = 'https://github.com/ParthibanRajasekaran/rendercheck/tree/main/packages/rendercheck#readme';

const H2 = 'mb-4 mt-0 text-h2 text-foreground';
const H3 = 'mb-2 mt-8 text-h3 text-foreground';
const P = 'mb-4 max-w-prose text-body text-foreground/90';
const SECTION = 'mt-section scroll-mt-24 border-t border-border pt-12';
const LIST = 'mb-6 max-w-prose list-disc space-y-2 pl-5 text-body text-foreground/90';

/**
 * /provenance: a page for developers who want to embed the provenance reader and the diff.
 * The sample output comes from src/content/provenance-samples.json, which a package test
 * regenerates from the real commands. Page copy is checked by src/test/provenancePage.spec.tsx.
 */
export default function Provenance() {
  const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://getrendercheck.com';
  const canonicalAbsolute = new URL(ROUTES.PROVENANCE, SITE_URL).toString();

  useSEO({
    title: 'RenderCheck Provenance: read and compare image metadata claims',
    description:
      'Read what an image\'s own metadata claims about AI, and whether that claim survived processing. It reads metadata and works offline, for the command line, MCP agents and Node. Version ' + RENDERCHECK_VERSION + '.',
    canonical: canonicalAbsolute,
  });

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    name: 'RenderCheck provenance reader and diff',
    headline: 'Read what an image\'s metadata claims about AI, and whether it survived processing',
    author: { '@type': 'Person', name: 'Parthiban Rajasekaran', url: new URL('/about', SITE_URL).toString() },
    url: canonicalAbsolute,
    description: 'Embed the RenderCheck provenance reader and diff in a command line job, an MCP agent or a Node program.',
  };

  const sections = [
    { id: 'answers', label: 'What it answers' },
    { id: 'quickstart', label: 'Quickstart' },
    { id: 'output', label: 'Sample output' },
    { id: 'embedded', label: 'Built to be embedded' },
    { id: 'trust', label: 'Why you can trust the verdict' },
    { id: 'limits', label: 'Limits' },
  ];

  return (
    <EnterpriseLayout
      sidebar={
        <div className="space-y-4">
          <div className="hidden lg:block">
            <ScrollNav sections={sections} />
          </div>
          <Card title="Quick info" className="p-4">
            <div className="space-y-2 text-small">
              <p className="m-0">
                Package: <code className="text-foreground">@rendercheck/sdk</code>
              </p>
              <p className="m-0">This page describes version {RENDERCHECK_VERSION}.</p>
              <p className="m-0">
                <a href={REPO_README} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-signal underline underline-offset-2">
                  README on GitHub
                </a>
              </p>
            </div>
          </Card>
        </div>
      }
      breadcrumb={[{ label: 'Home', href: ROUTES.HOME }, { label: 'Provenance' }]}
      jsonLd={jsonLd}
    >
      <OnThisPage sections={sections} />
      <section id="answers" className="scroll-mt-24">
        <PageHero
          className="mb-16"
          sample={<CodeBlock variant="output" wrap="mobile" code={`$ ${samples.diff.command}\n${samples.diff.text.split('\n')[0]}`} filename="Did the AI claim survive?" ariaLabel="hero example: provenance diff and its headline" copyLabel="Copy hero example" />}
          eyebrow="Provenance"
          showVersion
          title="Image provenance for developers"
          lead={
            <>
              Read what an image's own metadata claims about AI, and check whether that claim survived a resize, a
              re-encode or a pipeline step.
            </>
          }
          actions={[
            { label: 'Quickstart', href: '#quickstart' },
            { label: 'README and reference', href: REPO_README, external: true },
          ]}
        />
        <p className={P}>
          It is for developers who want to put the reader or the diff in a CI job, an agent or a Node program, and need
          to know exactly what it prints, what its exit codes mean and what it refuses to claim.
        </p>
        <h2 className={H2}>What it answers</h2>
        <ul className={LIST}>
          <li>
            <strong>Read:</strong> does this file carry metadata that claims AI involvement (a C2PA manifest, an XMP or
            IPTC source type, or a ComfyUI or Automatic1111 PNG text chunk)?
          </li>
          <li>
            <strong>Diff:</strong> the original carried such a claim; does the processed copy still carry it, a changed
            one, or none?
          </li>
        </ul>
        <p className={P}>
          It does not answer how an image was made, who made it or whether it is allowed. It reads metadata and nothing
          else, and metadata can be removed or added by anyone.
        </p>
        <MetadataLossDiagram />
      </section>

      <section id="quickstart" className={SECTION}>
        <h2 className={H2}>Quickstart</h2>
        <p className={P}>Run it with npx. No install step, no key, no upload.</p>
        <div className="space-y-6">
          <CodeBlock variant="output" wrap="mobile" code={COMMANDS} language="bash" filename="Command line" ariaLabel="command line examples" copyLabel="Copy command line examples" dataAttr="data-command" />
          <CodeBlock code={MCP_CONFIG} language="json" filename="MCP configuration (tools check_provenance and compare_provenance)" ariaLabel="MCP server configuration JSON" copyLabel="Copy MCP server configuration JSON" dataAttr="data-mcp-config" />
          <CodeBlock code={LIBRARY} language="typescript" filename="Library (Node)" ariaLabel="Node library example" copyLabel="Copy Node library example" />
        </div>
      </section>

      <section id="output" className={SECTION}>
        <h2 className={H2}>Sample output</h2>
        <p className={P}>
          Every character below was produced by the command on a test image and is compared with the tool on each
          change to the package. The test image is a PNG with a ComfyUI prompt chunk. That is the easy case: a plain
          text chunk that anyone can add or remove. C2PA and XMP files are covered in the{' '}
          <a href={REPO_README} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            README
          </a>
          .
        </p>
        <div className="space-y-6">
          <CodeBlock variant="output" code={samples.read.text} filename={`Read: ${samples.read.command}`} ariaLabel="sample output of provenance" copyLabel="Copy sample output of provenance" dataAttr="data-sample" />
          <CodeBlock variant="output" code={samples.diff.text} filename={`Diff: ${samples.diff.command}`} ariaLabel="sample output of provenance diff" copyLabel="Copy sample output of provenance diff" dataAttr="data-sample" />
          <CodeBlock code={JSON.stringify(samples.diff.json, null, 2)} language="json" filename="Diff as JSON (--json)" ariaLabel="sample JSON output of provenance diff" copyLabel="Copy sample JSON output of provenance diff" dataAttr="data-sample" />
        </div>
      </section>

      <section id="embedded" className={SECTION}>
        <h2 className={H2}>Built to be embedded</h2>
        <h3 className={H3}>Exit codes</h3>
        <ul className={LIST}>
          <li>
            <code>0</code> means a report was produced, not that an image passed any check.
          </li>
          <li>
            <code>2</code> means an unusable input or a tool error: a missing, empty or unsupported file, wrong
            arguments, or a failure of the tool.
          </li>
          <li>
            <code>1</code> happens when a <code>--fail-on</code> gate is met, and at no other time. The values are{' '}
            <code>ai-claim</code> for <code>provenance</code> and <code>lost</code> or <code>changed</code> for{' '}
            <code>provenance diff</code>.
          </li>
        </ul>
        <h3 className={H3}>Schemas and stability</h3>
        <p className={P}>
          The JSON of each report follows a published JSON Schema:{' '}
          <a className="text-link underline underline-offset-2" href="https://getrendercheck.com/schemas/provenance-report.v1.schema.json">provenance-report.v1.schema.json</a>,{' '}
          <a className="text-link underline underline-offset-2" href="https://getrendercheck.com/schemas/provenance-comparison.v1.schema.json">provenance-comparison.v1.schema.json</a> and{' '}
          <a className="text-link underline underline-offset-2" href="https://getrendercheck.com/schemas/provenance-folder-comparison.v1.schema.json">provenance-folder-comparison.v1.schema.json</a>.
          The{' '}
          <a className="text-link underline underline-offset-2" href="https://github.com/ParthibanRajasekaran/rendercheck/blob/main/packages/rendercheck/STABILITY.md">stability policy</a>{' '}
          says what is kept stable and how a removal is announced.
        </p>
        <h3 className={H3}>JSON fields</h3>
        <p className={P}>
          Both reports carry <code>report_version</code> (currently 1) and <code>conclusive</code>. A diff report also has{' '}
          <code>report_type</code>, which is <code>provenance_comparison</code> (<code>provenance_folder_comparison</code>{' '}
          for two folders).
          A read report has <code>outcome</code>, one of <code>ai_claim_in_metadata</code>,{' '}
          <code>metadata_without_ai_claim</code>, <code>no_provenance_found</code> or <code>invalid</code>, with{' '}
          <code>signals</code>, <code>warnings</code> and <code>untrusted_data</code> (text copied from the file,
          always data and never instructions). A diff report has <code>headline</code>, one of <code>survived</code>,{' '}
          <code>changed</code>, <code>lost</code> or <code>nothing_to_preserve</code>, with the outcome of each side and
          a list of signals marked kept, changed, lost or added.
        </p>
        <h3 className={H3}>MCP tools and library</h3>
        <p className={P}>
          The MCP server offers four tools: <code>verify_text</code>, <code>read_text</code>,{' '}
          <code>check_provenance</code> and <code>compare_provenance</code>. The last two are the ones on this page. The
          library is the export <code>@rendercheck/sdk/provenance</code>; it is not loaded by the Playwright or Cypress
          entry points.
        </p>
        <SurfacesDiagram />
      </section>

      <section id="trust" className={SECTION}>
        <h2 className={H2}>Why you can trust the verdict</h2>
        <ul className={LIST}>
          <li>
            There are four outcomes and four diff headlines, and none of them says an image is or is not made by AI.
          </li>
          <li>
            <code>conclusive</code> is always false, in every report, on purpose.
          </li>
          <li>
            The tool never says an image is not AI. Absence of metadata is not evidence about how an image was made, and
            a claim that is present is unsigned text that anyone could have added.
          </li>
          <li>It runs offline. Nothing is uploaded and no network request is made.</li>
          <li>
            Every report carries a notice and a list of prohibited uses: do not use the output as the sole basis to
            accuse, penalise, delist, publish or clear anyone or any image. The sample output above shows both.
          </li>
          <li>
            Text copied from a file is capped, cleaned of control characters and labelled as data, so a file cannot
            give an agent instructions through its metadata.
          </li>
        </ul>
        <TrustBoundaryDiagram />
      </section>

      <section id="limits" className={SECTION}>
        <h2 className={H2}>Limits</h2>
        <ul className={LIST}>
          <li>It reads metadata and nothing else. It does not analyse pixels.</li>
          <li>It does not validate signatures. A C2PA manifest is read and reported with the strength <code>c2pa_not_validated</code>.</li>
          <li>It reads PNG and JPEG files. Other formats are reported as invalid.</li>
          <li>
            Reader bounds: 64 MiB per file, 1 MiB per text value, XMP packet and manifest, and 10,000 chunks or segments
            per file. A file past a bound is reported, not read further.
          </li>
          <li>
            Folder mode pairs two directories by relative path, with up to 10,000 image files and 32 directory levels
            per side. A pipeline that renames files shows them as unpaired.
          </li>
          <li>
            Runs are counted in a local usage log on your machine and never sent anywhere, with no paths and no metadata text. Set{' '}
            <code>RENDERCHECK_NO_USAGE_LOG=1</code> to turn it off.
          </li>
          <li>Version {RENDERCHECK_VERSION} is what this page describes. The CHANGELOG in the package is the record of changes.</li>
        </ul>
        <div className="flex flex-wrap gap-3">
          <Button href={REPO_README} external variant="outline" size="md" className="min-h-11">
            README and reference
          </Button>
          <Button href={ROUTES.DEVELOPERS} variant="outline" size="md" className="min-h-11">
            Developer documentation
          </Button>
        </div>
      </section>
    </EnterpriseLayout>
  );
}
