/**
 * Offline checks for the provenance reader. `npm run test:offline` runs this file, with the
 * existing offline.spec.ts, in a Linux network namespace with no network at all. Task 10.2 adds
 * the run over the whole fixture corpus. For now it proves the blocking helper itself works.
 */
import { describe, expect, it } from 'vitest';
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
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
