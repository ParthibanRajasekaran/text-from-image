/**
 * Offline checks for the provenance reader. `npm run test:offline` runs this file, with the
 * existing offline.spec.ts, in a Linux network namespace with no network at all. It proves the
 * blocking helper works and runs the whole fixture corpus with every network call made to fail.
 * The same file also runs under plain `npm test`, where the stubs do the work on any system.
 */
import { describe, expect, it } from 'vitest';
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { checkProvenance, renderText } from '../src/provenance';
import { allFixtures } from './provenance/fixtures';
import { withNetworkBlocked } from './provenance/helpers/network';

describe('provenance: network helper', () => {
  it('the sandbox is offline when asked to be', async () => {
    if (!process.env.RENDERCHECK_EXPECT_NO_NETWORK) return;
    await expect(fetch('https://example.com', { signal: AbortSignal.timeout(4000) })).rejects.toThrow();
  });

  it('records and blocks fetch, http, https, net and dns calls', async () => {
    const { calls } = await withNetworkBlocked(async () => {
      const attempts: Array<() => unknown> = [
        () => fetch('https://example.com'),
        () => http.request('http://example.com'),
        () => http.get('http://example.com'),
        () => https.request('https://example.com'),
        () => https.get('https://example.com'),
        () => net.connect(80, 'example.com'),
        () => dns.lookup('example.com', () => undefined),
      ];
      for (const attempt of attempts) {
        try {
          await attempt();
        } catch {
          /* the call is made to fail; only the record matters */
        }
      }
    });
    expect(calls).toEqual(['fetch', 'http.request', 'http.get', 'https.request', 'https.get', 'net.connect', 'dns.lookup']);
  });

  it('reports no calls when the code under test makes none', async () => {
    const { calls, result } = await withNetworkBlocked(() => 21 * 2);
    expect(result).toBe(42);
    expect(calls).toEqual([]);
  });

  it('puts the real functions back, even when the code under test throws', async () => {
    const before = [globalThis.fetch, http.request, https.get, net.connect, dns.lookup];
    await expect(withNetworkBlocked(() => { throw new Error('boom'); })).rejects.toThrow('boom');
    expect([globalThis.fetch, http.request, https.get, net.connect, dns.lookup]).toEqual(before);
  });
});

describe('provenance: offline operation', () => {
  it('ai-image-provenance: Network calls made to fail', async () => {
    const fixtures = allFixtures();
    expect(fixtures.length).toBeGreaterThanOrEqual(95);
    // The remote manifest fixture is in the corpus, so the one case that could tempt a fetch is covered.
    const remote = fixtures.filter((f) => f.expected.notes?.includes('Remote manifest referenced, not fetched.'));
    expect(remote.length).toBeGreaterThan(0);

    const { calls, result } = await withNetworkBlocked(() =>
      fixtures.map((f) => {
        const report = checkProvenance(f.bytes);
        return { name: f.name, report, text: renderText(report) };
      }),
    );
    expect(calls).toEqual([]);
    // Every report was produced, with the outcome the fixture map declares, even though every call would fail.
    expect(result).toHaveLength(fixtures.length);
    for (const [i, f] of fixtures.entries()) {
      expect(result[i].report.outcome, f.name).toBe(f.expected.outcome);
      expect(result[i].text, f.name).toContain(result[i].report.notice);
    }
    for (const r of result.filter((x) => remote.some((f) => f.name === x.name))) {
      expect(r.report.warnings, r.name).toContain('Remote manifest referenced, not fetched.');
      expect(r.report.outcome, r.name).toBe('metadata_without_ai_claim');
    }
  });

  it('notices a network call when one is made, so an empty record means something', async () => {
    const { calls } = await withNetworkBlocked(async () => {
      try {
        await fetch('https://example.invalid/manifest');
      } catch {
        /* made to fail */
      }
      return checkProvenance(allFixtures()[0].bytes);
    });
    expect(calls).toEqual(['fetch']);
  });
});
