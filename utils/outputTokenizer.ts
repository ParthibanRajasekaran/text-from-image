/**
 * Output tokenizer for the code block's `output` variant.
 *
 * It exists only to colour a few words of the provenance report formats on the site. It is a pure
 * function of its input with three guarantees:
 *
 *  1. The tokens joined together are exactly the input. It never adds, removes or changes a character.
 *  2. It colours a fixed vocabulary only: the four outcomes and the four headlines when they stand as
 *     the value of an `outcome:` or `headline:` line (or of `original: outcome` and `processed:
 *     outcome` in a diff), comment lines that start with `#`, and the `$` of a command line.
 *  3. It never colours text that came from an image file. The report prints that text as JSON-encoded
 *     list lines (`  - "..."`) after the line `untrusted metadata text`. Such a line is plain, and so
 *     is every line after that header, so a file cannot forge a coloured verdict by what it contains.
 *
 * It does not read a report object and it does not decide what a verdict is: the colour follows the
 * word on the line, nothing else.
 */

export const OUTCOME_WORDS = ['ai_claim_in_metadata', 'metadata_without_ai_claim', 'no_provenance_found', 'invalid'] as const;
export const HEADLINE_WORDS = ['survived', 'changed', 'lost', 'nothing_to_preserve'] as const;

export type OutputTokenKind = 'plain' | 'prompt' | 'comment' | 'verdict';

export interface OutputToken {
  text: string;
  kind: OutputTokenKind;
}

const UNTRUSTED_HEADER = /^untrusted metadata text\b/;
/** A JSON-encoded list entry: `  - "..."`. */
const JSON_LINE = /^\s*-\s+"/;
const KEYED = /^(outcome|headline): (\S+)$/;
const DIFF_SIDE = /^((?:original|processed): outcome )(\S+)$/;

const isOutcome = (w: string) => (OUTCOME_WORDS as readonly string[]).includes(w);
const isHeadline = (w: string) => (HEADLINE_WORDS as readonly string[]).includes(w);

function tokenizeLine(content: string): OutputToken[] {
  if (/^\s*#/.test(content)) return [{ text: content, kind: 'comment' }];
  if (/^\$(?: |$)/.test(content)) return [{ text: '$', kind: 'prompt' }, ...(content.length > 1 ? [{ text: content.slice(1), kind: 'plain' as const }] : [])];
  const keyed = KEYED.exec(content);
  if (keyed && (keyed[1] === 'outcome' ? isOutcome(keyed[2]) : isHeadline(keyed[2]))) {
    const prefix = content.slice(0, content.length - keyed[2].length);
    return [{ text: prefix, kind: 'plain' }, { text: keyed[2], kind: 'verdict' }];
  }
  const side = DIFF_SIDE.exec(content);
  if (side && isOutcome(side[2])) return [{ text: side[1], kind: 'plain' }, { text: side[2], kind: 'verdict' }];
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
