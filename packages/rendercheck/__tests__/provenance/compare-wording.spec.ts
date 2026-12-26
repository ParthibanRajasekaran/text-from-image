/**
 * Task 2.7 of the add-provenance-diff change: the banned-wording checks for every text the
 * comparison writes. The comparison has no text renderer or help text yet (they come with the CLI
 * in group 4), so the text form is scanned there; here the JSON form of every headline, the
 * summaries, the warnings and the shared fixed texts are scanned.
 */
import { describe, expect, it } from 'vitest';
import { compareReports } from '../../src/provenance';
import { NOTICE, PROHIBITED_USES } from '../../src/provenance/report';
import { pairFixtures } from './builders/pairs';
import { allFixtures } from './fixtures';
import { bannedIn, bannedInReport, writtenText } from './helpers/wording';
import { checkProvenance } from '../../src/provenance';
import { compareBytes, reportOf } from './helpers/compare';

const corpus = allFixtures();
const fixture = (name: string): Uint8Array => corpus.find((f) => f.name === name)!.bytes;
const pairBytes = (name: string) => pairFixtures().find((p) => p.name === name)!;

const BY_HEADLINE = { survived: 'same-claim', changed: 'kind-changed', lost: 'claim-removed', nothing_to_preserve: 'original-without-claim' } as const;
const WARNINGS = ['original_scan_incomplete', 'processed_scan_incomplete', 'original_unreadable_signals', 'processed_unreadable_signals'];

describe('banned wording in the comparison', () => {
  it('provenance-comparison: All fixed texts', () => {
    const summaries = (Object.keys(BY_HEADLINE) as Array<keyof typeof BY_HEADLINE>).map((h) => {
      const p = pairBytes(BY_HEADLINE[h]);
      return reportOf(p.original, p.processed).summary;
    });
    expect(summaries).toHaveLength(4);
    for (const text of [...summaries, NOTICE, PROHIBITED_USES, ...WARNINGS]) expect(bannedIn(text), text).toEqual([]);
  });

  it('provenance-comparison: Every headline', () => {
    const seen = new Set<string>();
    for (const [headline, name] of Object.entries(BY_HEADLINE)) {
      const p = pairBytes(name);
      const r = reportOf(p.original, p.processed);
      expect(r.headline).toBe(headline);
      seen.add(r.headline);
      // JSON form: every key and every value, and the serialised text itself.
      expect(bannedInReport(r), headline).toEqual([]);
      expect(bannedIn(JSON.stringify(r)), headline).toEqual([]);
      expect(bannedIn(JSON.stringify(r, null, 2)), headline).toEqual([]);
    }
    expect(seen.size).toBe(4);
  });

  it('scans reports that carry warnings and signals of every kind', () => {
    const stopped = fixture('many-chunks');
    const damaged = fixture('c2pa-png-overrun');
    const reports = [
      compareBytes(stopped, damaged),
      compareBytes(damaged, stopped),
      compareBytes(fixture('c2pa-png-camera-with-workflow'), fixture('c2pa-png-trained')),
      compareBytes(fixture('banned-words-in-text'), fixture('banned-words-in-text')),
      ...pairFixtures().map((p) => compareBytes(p.original, p.processed)),
    ];
    for (const r of reports) {
      expect('ok' in r).toBe(false);
      expect(bannedInReport(r)).toEqual([]);
    }
  });

  it('does not carry the banned words that a file holds in its own text', () => {
    // The metadata of this fixture holds "realistic verified render". The comparison never copies it.
    expect(checkProvenance(fixture('banned-words-in-text')).untrusted_data[0].text).toContain('verified');
    const r = compareBytes(fixture('banned-words-in-text'), fixture('banned-words-in-text'));
    expect(JSON.stringify(r)).not.toMatch(/verified/i);
  });

  it('fails on a deliberately bad string', () => {
    const p = pairBytes('same-claim');
    const r = reportOf(p.original, p.processed);
    expect(bannedInReport({ ...r, summary: 'This image is not AI and is verified.' })).toEqual(expect.arrayContaining(['not AI', 'verified']));
    expect(bannedInReport({ ...r, warnings: ['safe'] })).toEqual(['safe']);
    expect(bannedInReport({ ...r, signals: [{ change: 'kept', type: 'xmp', original: { clean: true } }] })).toEqual(['clean']);
    expect(writtenText(r)).toContain(r.summary);
  });

  it('is applied to hand-made reports too', () => {
    const none = checkProvenance(pairBytes('claim-removed').processed);
    const claim = checkProvenance(pairBytes('claim-removed').original);
    const r = compareReports(claim, none);
    expect(bannedInReport(r)).toEqual([]);
  });
});
