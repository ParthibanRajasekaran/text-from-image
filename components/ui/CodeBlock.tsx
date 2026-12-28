import React, { useCallback, useEffect, useRef, useState } from 'react';
import { trackCodeBlockCopied } from '../../lib/analytics';
import { tokenizeOutput, type OutputToken, type OutputTone } from '../../utils/outputTokenizer';

interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
  className?: string;
  /** `output` colours the report vocabulary (verdict words, `#` comments, the `$` prompt). Default `code`. */
  variant?: 'code' | 'output';
  /** Maximum height in px before the block scrolls vertically. */
  maxHeight?: number;
  /** Wrap long lines instead of scrolling sideways. `mobile` wraps below the sm breakpoint and scrolls from sm up. */
  wrap?: boolean | 'mobile';
  /** Accessible name of the copy control. It never changes. */
  copyLabel?: string;
  /** Accessible name of the scrollable code area. Defaults to a name made from the variant and file name. */
  ariaLabel?: string;
  /** Name of a data attribute (for example `data-sample`) put on the code element, for tests that find it. */
  dataAttr?: `data-${string}`;
}

const TONE_CLASS: Record<OutputTone, string> = {
  good: 'text-code-good',
  bad: 'text-code-bad',
  change: 'text-code-change',
  accent: 'text-code-verdict',
  muted: 'text-code-comment',
};

/** The class of a coloured token, or undefined for plain text. The word is always kept, so colour is never the only signal. */
function tokenClass(t: OutputToken): string | undefined {
  switch (t.kind) {
    case 'prompt':
      return 'text-code-prompt select-none';
    case 'comment':
      return 'text-code-comment';
    case 'flag':
      return 'text-code-flag';
    case 'verdict':
    case 'signal':
      return `${t.tone ? TONE_CLASS[t.tone] : 'text-code-verdict'} font-semibold`;
    case 'muted':
      return TONE_CLASS.muted;
    default:
      return undefined;
  }
}

const COPIED = 'Copied to clipboard';
const FAILED = 'Copy failed. Select the text and copy it by hand.';

/**
 * CodeBlock: the one code and terminal output component of the site.
 * - Always dark, in both themes.
 * - Header row with the file name or language and a copy control that is 44 px high.
 * - The copy control keeps one accessible name. Its result is announced through one polite live
 *   region that sits outside the button.
 * - When the code is wider than the block, an edge fade shows that it scrolls, and the code area is
 *   keyboard focusable with a name.
 * - `variant="output"` colours report vocabulary through utils/outputTokenizer, which never changes text.
 */
export function CodeBlock({
  code,
  language,
  filename,
  className = '',
  variant = 'code',
  maxHeight,
  wrap = false,
  copyLabel = 'Copy code',
  ariaLabel,
  dataAttr,
}: CodeBlockProps) {
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [cue, setCue] = useState(false);
  const preRef = useRef<HTMLPreElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const measure = useCallback(() => {
    const el = preRef.current;
    if (!el) return;
    const wider = wrap !== true && el.scrollWidth - el.clientWidth > 1;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
    setCue(wider && !atEnd);
  }, [wrap]);

  useEffect(() => {
    measure();
    const el = preRef.current;
    let observer: ResizeObserver | undefined;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(el);
    }
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure, code]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleCopy = async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setMessage(COPIED);
      trackCodeBlockCopied({ filename: filename || language || 'code' });
    } catch {
      setCopied(false);
      setMessage(FAILED);
    }
    timer.current = setTimeout(() => {
      setCopied(false);
      setMessage('');
    }, 2500);
  };

  const label = filename ?? language ?? (variant === 'output' ? 'output' : '');
  const preLabel = ariaLabel ?? (variant === 'output' ? `Output example${filename ? ': ' + filename : ''}` : `${language || 'code'} code example${filename ? ': ' + filename : ''}`);

  return (
    <div data-code-block className={`overflow-hidden rounded-control border border-code-border bg-code-bg ${className}`}>
      <div className="flex min-h-11 items-center justify-between gap-2 border-b border-code-border pl-4 pr-1">
        <span data-code-label className="truncate font-mono text-code text-code-comment">{label}</span>
        {cue && (
          <span data-scroll-hint aria-hidden="true" className="ml-auto shrink-0 font-mono text-eyebrow text-code-flag">
            scroll &rarr;
          </span>
        )}
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copyLabel}
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control px-3 text-small font-medium text-code-text/80 transition-colors hover:bg-code-border/60 hover:text-code-text"
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {copied ? (
              <path d="M3 8.5l3.2 3.2L13 4.8" />
            ) : (
              <>
                <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
                <path d="M10.5 5.5V4A1.5 1.5 0 009 2.5H4A1.5 1.5 0 002.5 4v5A1.5 1.5 0 004 10.5h1.5" />
              </>
            )}
          </svg>
          <span>Copy</span>
        </button>
      </div>

      <div className="relative">
        <pre
          ref={preRef}
          onScroll={measure}
          className={`m-0 p-4 font-mono text-code text-code-text ${wrap === true ? 'whitespace-pre-wrap break-words overflow-x-hidden' : wrap === 'mobile' ? 'scrollbar-thin whitespace-pre-wrap break-words sm:whitespace-pre sm:overflow-x-auto' : 'scrollbar-thin whitespace-pre overflow-x-auto'}${maxHeight ? ' overflow-y-auto' : ''}`}
          style={maxHeight ? { maxHeight } : undefined}
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users must be able to scroll long code, as in LegalTable
          tabIndex={0}
          aria-label={preLabel}
        >
          <code {...(dataAttr ? { [dataAttr]: '' } : {})}>
            {variant === 'output'
              ? tokenizeOutput(code).map((t, i) =>
                  tokenClass(t) ? (
                    <span key={i} data-token={t.kind} data-tone={t.tone} className={tokenClass(t)}>
                      {t.text}
                    </span>
                  ) : (
                    t.text
                  ),
                )
              : code}
          </code>
        </pre>
        {cue && (
          <span
            data-scroll-cue
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-code-bg via-code-bg/80 to-transparent"
          />
        )}
      </div>

      {/* One polite live region, outside the button, so the button's name never changes. */}
      <span role="status" aria-live="polite" className="sr-only">
        {message}
      </span>
    </div>
  );
}
