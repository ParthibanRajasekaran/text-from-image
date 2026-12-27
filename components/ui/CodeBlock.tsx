import React, { useCallback, useEffect, useRef, useState } from 'react';
import { trackCodeBlockCopied } from '../../lib/analytics';
import { tokenizeOutput, type OutputTokenKind } from '../../utils/outputTokenizer';

interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
  className?: string;
  /** `output` colours the report vocabulary (verdict words, `#` comments, the `$` prompt). Default `code`. */
  variant?: 'code' | 'output';
  /** Maximum height in px before the block scrolls vertically. */
  maxHeight?: number;
  /** Wrap long lines instead of scrolling sideways. */
  wrap?: boolean;
  /** Accessible name of the copy control. It never changes. */
  copyLabel?: string;
  /** Accessible name of the scrollable code area. Defaults to a name made from the variant and file name. */
  ariaLabel?: string;
  /** Name of a data attribute (for example `data-sample`) put on the code element, for tests that find it. */
  dataAttr?: `data-${string}`;
}

const TOKEN_CLASS: Record<OutputTokenKind, string | undefined> = {
  plain: undefined,
  prompt: 'text-code-prompt select-none',
  comment: 'text-code-comment',
  verdict: 'text-code-verdict font-semibold',
};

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
    const wider = !wrap && el.scrollWidth - el.clientWidth > 1;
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
        <span className="truncate font-mono text-eyebrow uppercase text-code-comment">{label}</span>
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
          className={`m-0 p-4 font-mono text-code text-code-text ${wrap ? 'whitespace-pre-wrap break-words overflow-x-hidden' : 'whitespace-pre overflow-x-auto'}${maxHeight ? ' overflow-y-auto' : ''}`}
          style={maxHeight ? { maxHeight } : undefined}
          tabIndex={0}
          aria-label={preLabel}
        >
          <code {...(dataAttr ? { [dataAttr]: '' } : {})}>
            {variant === 'output'
              ? tokenizeOutput(code).map((t, i) =>
                  TOKEN_CLASS[t.kind] ? (
                    <span key={i} data-token={t.kind} className={TOKEN_CLASS[t.kind]}>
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
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-code-bg to-transparent"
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
