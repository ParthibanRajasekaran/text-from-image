/** Every fixture runs through checkProvenance, and every field its `expected` declares is checked against the report. */
import { describe, expect, it } from 'vitest';
import { checkProvenance, type ProvenanceReport } from '../../src/provenance';
import { allFixtures, type Fixture } from './fixtures';
import { bannedIn, writtenText } from './helpers/wording';
import { withNetworkBlocked } from './helpers/network';

const all = allFixtures();
const REMOTE_NOTE = 'Remote manifest referenced, not fetched.';
const codePoints = (s: string): number => [...s].length;

function check(f: Fixture, r: ProvenanceReport): void {
  const e = f.expected;
  expect(r.outcome).toBe(e.outcome);
  if (e.outcome === 'invalid') expect(r.reason).toContain(e.reason!);
  else expect(r.reason).toBeUndefined();

  // Warnings: the declared ones, exactly, once the plain notes are set aside.
  const notes = e.notes ?? [];
  expect(r.warnings.filter((w) => !notes.includes(w)).sort()).toEqual([...(e.warnings ?? [])].sort());
  for (const n of notes) expect(r.warnings).toContain(n);
  if (!notes.includes(REMOTE_NOTE)) expect(r.warnings).not.toContain(REMOTE_NOTE);

  // Unreadable signals: the declared kinds, and none when none are declared.
  // An invalid report may still list what was found unreadable before the container failed.
  if (e.unreadableSignals !== undefined || e.outcome !== 'invalid') expect(r.unreadable_signals.map((u) => u.kind).sort()).toEqual([...(e.unreadableSignals ?? [])].sort());
  for (const u of r.unreadable_signals) expect(u.reason.length).toBeGreaterThan(0);

  // Claims: every claim in the report is one of the declared shapes and every declared shape appears,
  // in the declared order of first appearance (a fixture may carry the same claim shape several times).
  const claims = r.signals.filter((s) => s.ai_claim).map((s) => ({ type: s.type, strength: s.claim_strength, kind: s.claim_kind }));
  const distinct = claims.filter((c, i) => claims.findIndex((d) => JSON.stringify(d) === JSON.stringify(c)) === i);
  expect(distinct).toEqual(e.claims ?? []);
  if (e.signalCount !== undefined) expect(r.signals).toHaveLength(e.signalCount);

  // The outcome, the signals and the untrusted list agree with each other.
  if (e.outcome === 'ai_claim_in_metadata') expect(claims.length).toBeGreaterThan(0);
  if (e.outcome === 'metadata_without_ai_claim') expect(r.signals.length).toBeGreaterThan(0);
  if (e.outcome === 'no_provenance_found') expect(r.signals).toEqual([]);

  const u = e.untrusted;
  if (u) {
    if (u.firstEntryChars !== undefined) expect(codePoints(r.untrusted_data[0].text)).toBe(u.firstEntryChars);
    if (u.firstEntryTruncated !== undefined) expect(r.untrusted_data[0].truncated).toBe(u.firstEntryTruncated);
    if (u.totalChars !== undefined) expect(r.untrusted_data.reduce((n, x) => n + codePoints(x.text), 0)).toBe(u.totalChars);
    if (u.totalTruncated !== undefined) expect(r.untrusted_data_truncated).toBe(u.totalTruncated);
  }
}

describe('corpus: every fixture through checkProvenance', () => {
  it('has the fixtures it expects to run', () => {
    expect(all.length).toBeGreaterThanOrEqual(95);
  });

  it.each(all.map((f) => [f.name, f] as const))('%s', (_name, f) => {
    const r = checkProvenance(f.bytes);
    check(f, r);
    // The same bytes always give the same report.
    expect(JSON.stringify(checkProvenance(f.bytes))).toBe(JSON.stringify(r));
    // Nothing this feature writes holds a banned word, and untrusted_data is the only place file text may be.
    expect(bannedIn(writtenText(r).join('\n')), f.name).toEqual([]);
    expect(r.conclusive).toBe(false);
    expect(r.report_version).toBe(1);
  });

  it('makes no network call for any fixture', async () => {
    const { calls } = await withNetworkBlocked(() => all.map((f) => checkProvenance(f.bytes)));
    expect(calls).toEqual([]);
  });

  it('gives the paired fixtures one and the same report', () => {
    const report = (n: string) => JSON.stringify(checkProvenance(all.find((f) => f.name === n)!.bytes));
    expect(report('pixels-a')).toBe(report('pixels-b'));
    expect(report('c2pa-signature-a')).toBe(report('c2pa-signature-b'));
    expect(report('stripped')).toBe(report('png-named-txt'));
  });
});
