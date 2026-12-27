/**
 * Output tokenizer for the code block's `output` variant.
 *
 * It exists only to colour a few words of the provenance report formats on the site. It is a pure
 * function of its input with three guarantees:
 *
 *  1. The tokens joined together are exactly the input. It never adds, removes or changes a character.
 *  2. It colours a fixed vocabulary only: the four outcomes and the four headlines when they stand as
 *     the value of an `outcome:` or `headline:` line (or of `original: outcome` and `processed:
 *     outcome` in a diff), the change word of a diff signal line (kept, lost, changed, added), the
 *     line `conclusive: false`, comment lines that start with `#`, the `$` of a command line and the
 *     `--flags` of a command line that starts with `npx` or `npm`. Each coloured word also keeps its
 *     text, so colour is never the only signal.
 *  3. It never colours text that came from an image file. The report prints that text as JSON-encoded
 *     list lines (`  - "..."`) after the line `untrusted metadata text`. Such a line is plain, and so
 *     is every line after that header, so a file cannot forge a coloured verdict by what it contains.
 *
 * It does not read a report object and it does not decide what a verdict is: the colour follows the
 * word on the line, nothing else.
 */

export const OUTCOME_WORDS = ['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found', 'invalid'] as const;
export const HEADLINE_WORDS = ['survived', 'changed', 'lost', 'nothing_to_preserve'] as const;

export type OutputTokenKind = 'plain' | 'prompt' | 'comment' | 'verdict' | 'signal' | 'flag' | 'muted';
/** How a coloured word reads: good (survived, kept), bad (lost), change (changed, added), accent, or muted. */
export type OutputTone = 'good' | 'bad' | 'change' | 'accent' | 'muted';

export interface OutputToken {
  text: string;
  kind: OutputTokenKind;
  tone?: OutputTone;
}

const WORD_TONE: Record<string, OutputTone> = {
  survived: 'good',
  lost: 'bad',
  changed: 'change',
  nothing_to_preserve: 'muted',
  ai_claim_in_metadata: 'accent',
  metadata_without_ai_claim: 'muted',
  no_provenance_found: 'muted',
  invalid: 'change',
};
const SIGNAL_TONE: Record<string, OutputTone> = { kept: 'good', lost: 'bad', changed: 'change', added: 'change' };

const UNTRUSTED_HEADER = /^untrusted metadata text\b/;
/** A JSON-encoded list entry: `  - "..."`. */
const JSON_LINE = /^\s*-\s+"/;
const KEYED = /^(outcome|headline): (\S+)$/;
const SIGNAL_LINE = /^(\s*-\s+)(kept|lost|changed|added)(: .*)$/;
const COMMAND = /^(?:\$ )?(?:npx|npm) /;
const DIFF_SIDE = /^((?:original|processed): outcome )(\S+)$/;

const isOutcome = (w: string) => (OUTCOME_WORDS as readonly string[]).includes(w);
const isHeadline = (w: string) => (HEADLINE_WORDS as readonly string[]).includes(w);

/** Splits a command line into plain text and `--flags`. */
function commandTokens(content: string): OutputToken[] {
  const out: OutputToken[] = [];
  for (const part of content.split(/(\s--[a-z][a-z-]*)/)) {
    if (!part) continue;
    const m = /^(\s)(--[a-z][a-z-]*)$/.exec(part);
    if (m) out.push({ text: m[1], kind: 'plain' }, { text: m[2], kind: 'flag' });
    else out.push({ text: part, kind: 'plain' });
  }
  return out;
}

function tokenizeLine(content: string): OutputToken[] {
  if (/^\s*#/.test(content)) return [{ text: content, kind: 'comment' }];
  if (/^\$(?: |$)/.test(content)) {
    const rest = content.slice(1);
    return [{ text: '$', kind: 'prompt' }, ...(rest ? (COMMAND.test(content) ? commandTokens(rest) : [{ text: rest, kind: 'plain' as const }]) : [])];
  }
  if (COMMAND.test(content)) return commandTokens(content);
  if (content === 'conclusive: false') return [{ text: content, kind: 'muted', tone: 'muted' }];
  const signal = SIGNAL_LINE.exec(content);
  if (signal) return [{ text: signal[1], kind: 'plain' }, { text: signal[2], kind: 'signal', tone: SIGNAL_TONE[signal[2]] }, { text: signal[3], kind: 'plain' }];
  const keyed = KEYED.exec(content);
  if (keyed && (keyed[1] === 'outcome' ? isOutcome(keyed[2]) : isHeadline(keyed[2]))) {
    const prefix = content.slice(0, content.length - keyed[2].length);
    return [{ text: prefix, kind: 'plain' }, { text: keyed[2], kind: 'verdict', tone: WORD_TONE[keyed[2]] }];
  }
  const side = DIFF_SIDE.exec(content);
  if (side && isOutcome(side[2])) return [{ text: side[1], kind: 'plain' }, { text: side[2], kind: 'verdict', tone: WORD_TONE[side[2]] }];
  return [{ text: content, kind: 'plain' }];
}

export function tokenizeOutput(text: string): OutputToken[] {
  const out: OutputToken[] = [];
  const push = (t: OutputToken) => {
    if (!t.text) return;
    const last = out[out.length - 1];
    if (last && last.kind === 'plain' && t.kind === 'plain') last.text += t.text;
    else out.push({ ...t });
  };

  let untrusted = false;
  // Split after each line feed so the terminators stay in the pieces and the join is exact.
  for (const piece of text.split(/(?<=\n)/)) {
    const terminator = /\r?\n$/.exec(piece)?.[0] ?? '';
    const content = piece.slice(0, piece.length - terminator.length);
    if (untrusted || JSON_LINE.test(content)) {
      push({ text: piece, kind: 'plain' });
      continue;
    }
    if (UNTRUSTED_HEADER.test(content)) {
      untrusted = true;
      push({ text: piece, kind: 'plain' });
      continue;
    }
    for (const t of tokenizeLine(content)) push(t);
    push({ text: terminator, kind: 'plain' });
  }
  return out;
}
