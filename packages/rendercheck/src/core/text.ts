/**
 * Text comparison helpers shared by the matchers and the website demo.
 */

/** Collapse whitespace (including non-breaking spaces) and drop bidi marks; lower-case unless `ignoreCase` is false. Punctuation and symbols are kept. */
export function normalizeText(s: string, ignoreCase = true): string {
  // Direction marks are invisible, so OCR never reads them; DOM text and Intl output often contain them.
  const t = s.replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  return ignoreCase ? t.toLowerCase() : t;
}

const DIGIT_AT_END = /\p{Nd}$/u;
const DIGIT_AT_START = /^\p{Nd}/u;
// Decimal and thousands separators: full stop, comma, apostrophes (Swiss grouping) and the Arabic ones.
const SEP = "[.,'\\u2019\\u066b\\u066c]";
const SEPARATOR_THEN_DIGIT = new RegExp(`^${SEP}\\p{Nd}`, 'u');
const DIGIT_THEN_SEPARATOR = new RegExp(`\\p{Nd}${SEP}$`, 'u');
const LETTER_OR_DIGIT = /[\p{L}\p{Nd}]$/u;
// hyphen-minus, the Unicode minus sign and the en dash
const MINUS = /[-\u2212\u2013]$/;
const STARTS_WITH_CURRENCY = /^\p{Sc}/u;

/**
 * Where `needle` first occurs in `haystack` as a whole number, or -1. Matching is by substring, with one
 * rule about numbers: a match must not be a piece of a longer number. If the needle begins with a digit,
 * the text before the match must not be a digit, a decimal or thousands separator that follows a digit, or
 * a minus sign that starts a negative number. If it ends with a digit, the text after the match must not be
 * a digit or a separator followed by a digit. So `$14.00` is not found in `$14.001`, `14.00` is not found in
 * `-14.00`, `234.50` is not found in `1,234.50`, and `$14` is not found in `$14.99` or `$14,000`, but
 * `Total: $14.00` is found in `Total: $14.00 USD`.
 */
export function indexOfWhole(haystack: string, needle: string, from = 0): number {
  if (!needle) return -1;
  const startsWithDigit = DIGIT_AT_START.test(needle);
  // `-$14.00` is a negative amount just as `-14.00` is, so a leading currency sign gets the sign check too
  const startsLikeNumber = startsWithDigit || STARTS_WITH_CURRENCY.test(needle);
  const endsWithDigit = DIGIT_AT_END.test(needle);
  let i = haystack.indexOf(needle, from);
  while (i !== -1) {
    // two UTF-16 units are enough to see one code point of a digit, and three a digit and its separator
    const before = haystack.slice(Math.max(0, i - 3), i);
    const after = haystack.slice(i + needle.length, i + needle.length + 3);
    let longerBefore = false;
    if (startsLikeNumber) {
      longerBefore = startsWithDigit && (DIGIT_AT_END.test(before) || DIGIT_THEN_SEPARATOR.test(before));
      if (!longerBefore && MINUS.test(before)) {
        // a minus sign directly in front is the sign of a negative number unless it joins two things
        // (a date, a range, a hyphenated word), which is when a letter or digit comes before it
        const beforeMinus = before.slice(0, -1);
        longerBefore = !LETTER_OR_DIGIT.test(beforeMinus);
      }
    }
    const longerAfter = endsWithDigit && (DIGIT_AT_START.test(after) || SEPARATOR_THEN_DIGIT.test(after));
    if (!longerBefore && !longerAfter) return i;
    i = haystack.indexOf(needle, i + 1);
  }
  return -1;
}

export const containsWhole = (haystack: string, needle: string): boolean => indexOfWhole(haystack, needle) !== -1;

type Op = 'eq' | 'sub' | 'del' | 'ins';

/** The exact character diff is only computed when its table fits in this many cells (about 16 MB). */
const MAX_DIFF_CELLS = 4_000_000;

/**
 * Levenshtein edit script from `a` to `b`. When the exact table would be too large, the common start and
 * end are matched first, which is all most real mismatches need. If what is left is still too large, the
 * middle is reported as one block replacement, which is an upper bound on the distance and an approximate diff.
 * The verdict of an assertion never depends on this function.
 */
function editScript(a: string, b: string): Op[] {
  // Small inputs get the exact diff of the whole strings, with the alignment the display has always used.
  if ((a.length + 1) * (b.length + 1) <= MAX_DIFF_CELLS) return middleScript(a, b);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const head: Op[] = Array(start).fill('eq');
  const tail: Op[] = Array(a.length - endA).fill('eq');
  return [...head, ...middleScript(a.slice(start, endA), b.slice(start, endB)), ...tail];
}

function middleScript(a: string, b: string): Op[] {
  const n = a.length;
  const m = b.length;
  if (n === 0) return Array(m).fill('ins');
  if (m === 0) return Array(n).fill('del');
  if ((n + 1) * (m + 1) > MAX_DIFF_CELLS) {
    const common = Math.min(n, m);
    return [...Array(common).fill('sub'), ...Array(n - common).fill('del'), ...Array(m - common).fill('ins')];
  }
  const w = m + 1;
  const dp = new Uint32Array((n + 1) * w);
  for (let j = 0; j <= m; j++) dp[j] = j;
  for (let i = 1; i <= n; i++) {
    dp[i * w] = i;
    for (let j = 1; j <= m; j++) {
      dp[i * w + j] = Math.min(dp[(i - 1) * w + j] + 1, dp[i * w + j - 1] + 1, dp[(i - 1) * w + j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  const ops: Op[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && dp[i * w + j] === dp[(i - 1) * w + j - 1]) {
      ops.push('eq');
      i--;
      j--;
    } else if (i > 0 && j > 0 && dp[i * w + j] === dp[(i - 1) * w + j - 1] + 1) {
      ops.push('sub');
      i--;
      j--;
    } else if (i > 0 && dp[i * w + j] === dp[(i - 1) * w + j] + 1) {
      ops.push('del');
      i--;
    } else {
      ops.push('ins');
      j--;
    }
  }
  return ops.reverse();
}

/** 1 - editDistance / longerLength, after normalising. 1 means identical. */
export function similarity(a: string, b: string, ignoreCase = true): number {
  const x = normalizeText(a, ignoreCase);
  const y = normalizeText(b, ignoreCase);
  if (x === y) return 1;
  if (!x.length || !y.length) return 0;
  const edits = editScript(x, y).filter((o) => o !== 'eq').length;
  return 1 - edits / Math.max(x.length, y.length);
}

/**
 * Show exactly where two strings differ by wrapping the differing characters in [ ].
 *   highlightDiff('Total: $14.00', 'Total: €14.00') -> { expected: 'Total: [$]14.00', actual: 'Total: [€]14.00' }
 * An empty [] marks a character the other string has and this one lacks.
 */
export function highlightDiff(expected: string, actual: string): { expected: string; actual: string } {
  const a = expected;
  const b = actual;
  const ops = editScript(a, b);
  let ea = '';
  let eb = '';
  let i = 0;
  let j = 0;
  let openA = false;
  let openB = false;
  const close = () => {
    if (openA) ea += ']';
    if (openB) eb += ']';
    openA = openB = false;
  };
  let inDiff = false;
  for (const op of ops) {
    if (op === 'eq') {
      if (inDiff) {
        close();
        inDiff = false;
      }
      ea += a[i++];
      eb += b[j++];
      continue;
    }
    if (!inDiff) {
      ea += '[';
      eb += '[';
      openA = openB = true;
      inDiff = true;
    }
    if (op === 'sub') {
      ea += a[i++];
      eb += b[j++];
    } else if (op === 'del') {
      ea += a[i++];
    } else {
      eb += b[j++];
    }
  }
  if (inDiff) close();
  return { expected: ea, actual: eb };
}
