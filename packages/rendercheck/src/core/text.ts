/**
 * Text comparison helpers shared by the matchers and the website demo.
 */

/** Collapse whitespace (including non-breaking spaces) and drop bidi marks; lower-case unless `ignoreCase` is false. Punctuation and symbols are kept. */
export function normalizeText(s: string, ignoreCase = true): string {
  // Direction marks are invisible, so OCR never reads them; DOM text and Intl output often contain them.
  const t = s.replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  return ignoreCase ? t.toLowerCase() : t;
}

const DIGIT = /\p{Nd}/u;
const isDigit = (c: string | undefined) => c !== undefined && DIGIT.test(c);

/**
 * Where `needle` first occurs in `haystack` as a whole number, or -1. Matching is by substring, with one
 * rule: if the needle begins with a digit, the character before the match is not a digit, and if it ends
 * with a digit, the character after the match is not a digit. So `$14` is found in `$14.00` but not in
 * `$140.00`, and `1.234,50 €` is not found in `11.234,50 €`.
 */
export function indexOfWhole(haystack: string, needle: string, from = 0): number {
  if (!needle) return -1;
  const startsWithDigit = isDigit(needle[0]);
  const endsWithDigit = isDigit(needle[needle.length - 1]);
  let i = haystack.indexOf(needle, from);
  while (i !== -1) {
    const longerBefore = startsWithDigit && isDigit(haystack[i - 1]);
    const longerAfter = endsWithDigit && isDigit(haystack[i + needle.length]);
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
