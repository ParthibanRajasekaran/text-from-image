/**
 * Banned-wording scan (task 3.4). Whole words and phrases, case-insensitive. Text taken from image
 * metadata lives only inside `untrusted_data` and is exempt, so scans run on a report with that
 * field removed.
 */
export const BANNED = [
  'real',
  'authentic',
  'genuine',
  'human-made',
  'not AI',
  'verified',
  'trusted',
  'clean',
  'safe',
  'detected',
  'flagged',
  'identified',
] as const;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A word boundary here means: not preceded or followed by a letter, digit or underscore.
const PATTERNS = BANNED.map((w) => ({ w, re: new RegExp(`(?<![\\p{L}\\p{N}_])${escape(w)}(?![\\p{L}\\p{N}_])`, 'iu') }));

/** The banned words and phrases found in `text`. */
export function bannedIn(text: string): string[] {
  return PATTERNS.filter((p) => p.re.test(text)).map((p) => p.w);
}

/** Every string value and key in a report outside `untrusted_data`. */
export function writtenText(report: unknown): string[] {
  const out: string[] = [];
  const walk = (v: unknown, key?: string): void => {
    if (key === 'untrusted_data') return;
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x));
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        out.push(k);
        walk(x, k);
      }
    }
  };
  walk(report);
  return out;
}

/** Banned words in all text a report writes, outside `untrusted_data`. */
export function bannedInReport(report: unknown): string[] {
  return [...new Set(writtenText(report).flatMap(bannedIn))];
}
