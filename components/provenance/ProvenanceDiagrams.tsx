import React from 'react';

/**
 * Three architecture diagrams for /provenance. Inline SVG, drawn on a 360 unit wide grid so that they
 * stay readable at 375 px (scale about 0.95) and are capped in width on large screens. Colours come from
 * theme tokens (fill-surface, currentColor, signal), so they work in light and dark. Every label names a
 * stage of an image path or something that exists in packages/rendercheck: the reader checkProvenance,
 * the diff, the three surfaces, the sanitiser, the untrusted_data field and the summary.
 * src/test/provenanceDiagrams.spec.tsx checks the labels against that list.
 */

interface FigureProps {
  id: string;
  title: string;
  desc: string;
  caption: React.ReactNode;
  height: number;
  children: React.ReactNode;
}

function Figure({ id, title, desc, caption, height, children }: FigureProps) {
  return (
    <figure data-diagram={id} className="mx-auto my-6 max-w-lg">
      <svg
        viewBox={`0 0 360 ${height}`}
        role="img"
        aria-labelledby={`${id}-title ${id}-desc`}
        className="block h-auto w-full text-foreground"
        fontFamily="inherit"
        fontSize="13"
      >
        <title id={`${id}-title`}>{title}</title>
        <desc id={`${id}-desc`}>{desc}</desc>
        <defs>
          <marker id={`${id}-arrow`} viewBox="0 0 8 8" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0 0 L8 4 L0 8 z" fill="currentColor" />
          </marker>
          {/* the same arrowhead in the colour of the blocked path */}
          <marker id={`${id}-arrow-blocked`} viewBox="0 0 8 8" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" className="text-destructive-text">
            <path d="M0 0 L8 4 L0 8 z" fill="currentColor" />
          </marker>
        </defs>
        {children}
      </svg>
      <figcaption className="mt-2 text-small text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}

/** A box with one or two centred lines of text. */
function Box({ x, y, w, h = 44, title, sub, mono = false, kind = 'plain' }: { x: number; y: number; w: number; h?: number; title: string; sub?: string; mono?: boolean; kind?: 'plain' | 'signal' | 'untrusted' }) {
  const cx = x + w / 2;
  const stroke = kind === 'signal' ? 'stroke-signal' : 'stroke-current';
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={8}
        className={`fill-surface ${stroke}`}
        strokeWidth={kind === 'signal' ? 1.5 : 1}
        strokeOpacity={kind === 'signal' ? 1 : 0.4}
        strokeDasharray={kind === 'untrusted' ? '4 3' : undefined}
      />
      <text x={cx} y={sub ? y + h / 2 - 3 : y + h / 2 + 4.5} textAnchor="middle" className="fill-foreground" fontFamily={mono ? 'ui-monospace, monospace' : undefined} fontWeight={mono ? 500 : 600}>
        {title}
      </text>
      {sub && (
        <text x={cx} y={y + h / 2 + 14} textAnchor="middle" fontSize="12" className="fill-muted-foreground">
          {sub}
        </text>
      )}
    </g>
  );
}

function Arrow({ id, d, dashed = false }: { id: string; d: string; dashed?: boolean }) {
  return <path d={d} fill="none" stroke="currentColor" strokeOpacity={0.7} strokeWidth={1.25} strokeDasharray={dashed ? '3 3' : undefined} markerEnd={`url(#${id}-arrow)`} />;
}

function Note({ x, y, children, anchor = 'start' }: { x: number; y: number; children: string; anchor?: 'start' | 'middle' | 'end' }) {
  return (
    <text x={x} y={y} fontSize="12" textAnchor={anchor} className="fill-muted-foreground">
      {children}
    </text>
  );
}

/** (a) Where metadata can be lost along an image path, and where the reader and the diff look. */
export function MetadataLossDiagram() {
  const id = 'diagram-loss';
  const stages = [
    { y: 24, label: 'Generator' },
    { y: 118, label: 'Editor' },
    { y: 212, label: 'Resize or CDN' },
    { y: 306, label: 'Upload' },
  ];
  return (
    <Figure
      id={id}
      height={374}
      title="Where metadata can be lost along an image path"
      desc="An image moves from a generator through an editor, a resize or CDN step and an upload. Any step may lose metadata. The provenance reader looks at the file at one point. The provenance diff compares the file at the start with the file at the end."
      caption={
        <>
          An image passes through steps that can remove or rewrite its metadata. <code>provenance</code> reads the
          file at one point. <code>provenance diff</code> compares an original with a processed copy and says whether the
          AI claim in the original survived.
        </>
      }
    >
      {stages.map((s, i) => (
        <g key={s.label}>
          <Box x={16} y={s.y} w={140} title={s.label} />
          {i < stages.length - 1 && (
            <>
              <Arrow id={id} d={`M86 ${s.y + 46} V${stages[i + 1].y - 2}`} />
              <Note x={96} y={s.y + 74}>may be lost</Note>
            </>
          )}
        </g>
      ))}
      <Arrow id={id} d="M156 46 H196" dashed />
      <Arrow id={id} d="M156 328 H196" dashed />
      <Box x={196} y={24} w={148} title="provenance" sub="read" kind="signal" mono />
      <Box x={196} y={306} w={148} title="provenance" sub="read" kind="signal" mono />
      <Box x={196} y={165} w={148} title="provenance diff" sub="original vs processed" kind="signal" mono />
      <Arrow id={id} d="M270 68 V163" />
      <Arrow id={id} d="M270 306 V211" />
      <Note x={278} y={120}>original</Note>
      <Note x={278} y={264}>processed</Note>
    </Figure>
  );
}

/** (b) One reader and one report behind the command line, the library and the MCP server. */
export function SurfacesDiagram() {
  const id = 'diagram-surfaces';
  return (
    <Figure
      id={id}
      height={376}
      title="One core, three surfaces"
      desc="The command line, the library and the MCP server all call one reader, checkProvenance. It returns one report with report_version and conclusive, which has a published schema under /schemas. The command line sets an exit code, and the report is available as JSON for scripts and agents."
      caption={
        <>
          The command line, the library and the MCP server call the same reader and get the same report, which has a
          published JSON Schema under <code>/schemas</code>. The command line also sets an exit code; scripts and
          agents read the JSON.
        </>
      }
    >
      <Box x={12} y={16} w={104} h={40} title="CLI" />
      <Box x={128} y={16} w={104} h={40} title="Library" />
      <Box x={244} y={16} w={104} h={40} title="MCP server" />
      <Arrow id={id} d="M64 58 L120 106" />
      <Arrow id={id} d="M180 58 V106" />
      <Arrow id={id} d="M296 58 L240 106" />
      <Note x={188} y={86}>call</Note>
      <Box x={60} y={108} w={240} h={52} title="One reader" sub="checkProvenance" />
      <Arrow id={id} d="M180 162 V196" />
      <Note x={188} y={184}>returns</Note>
      <Box x={60} y={198} w={240} h={52} title="One report" sub="report_version, conclusive" />
      <Arrow id={id} d="M130 252 L92 286" />
      <Arrow id={id} d="M230 252 L268 286" />
      <Box x={16} y={288} w={152} title="Exit code" sub="0, 1 or 2" />
      <Box x={192} y={288} w={152} title="JSON" sub="for scripts and agents" kind="signal" />
    </Figure>
  );
}

/** (c) Untrusted metadata text passes a sanitiser into untrusted_data and never enters the summary. */
export function TrustBoundaryDiagram() {
  const id = 'diagram-trust';
  return (
    <Figure
      id={id}
      height={362}
      title="How untrusted metadata text is kept out of the summary"
      desc="Text copied from image metadata is untrusted. It passes the sanitiser, which replaces hidden characters and caps length, and is stored in the untrusted_data field, which is labelled as data. The summary is built from fixed templates and never receives the metadata text."
      caption={
        <>
          Text copied from a file goes through the sanitiser into <code>untrusted_data</code>, which is labelled as data.
          The <code>summary</code> comes from fixed templates, so a file cannot put words into it.
        </>
      }
    >
      <Box x={80} y={16} w={200} h={48} title="File metadata text" sub="untrusted" kind="untrusted" />
      <Arrow id={id} d="M180 66 V102" />
      <Box x={50} y={104} w={260} h={52} title="sanitiser" sub="replaces hidden characters, caps length" />
      <Arrow id={id} d="M180 158 V198" />
      <Box x={80} y={200} w={200} h={48} title="untrusted_data" sub="labelled data, not instructions" mono kind="signal" />
      <path d="M310 130 H338 V320 H284" fill="none" className="stroke-destructive-text" strokeWidth={1.5} strokeDasharray="4 3" markerEnd={`url(#${id}-arrow-blocked)`} />
      <g className="stroke-destructive-text" strokeWidth={2} strokeLinecap="round">
        <path d="M331 218 L345 232" />
        <path d="M345 218 L331 232" />
      </g>
      <text x={330} y={258} fontSize="12" textAnchor="end" className="fill-destructive-text">never reaches</text>
      <text x={330} y={273} fontSize="12" textAnchor="end" className="fill-destructive-text">the summary</text>
      <Box x={80} y={296} w={200} h={48} title="summary" sub="fixed templates" mono />
    </Figure>
  );
}
