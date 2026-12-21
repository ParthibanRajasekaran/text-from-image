/**
 * Makes every network entry point of the main thread fail and records each attempt, so a test can
 * prove the code under test made no network call. Worker threads are not covered (the import
 * allow-list guards against them), and `npm run test:offline` removes the network altogether.
 */
import { vi } from 'vitest';
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

export interface NetworkBlocked<T> {
  result: T;
  /** Names of the network functions the code tried to call, in order. */
  calls: string[];
}

export async function withNetworkBlocked<T>(fn: () => T | Promise<T>): Promise<NetworkBlocked<T>> {
  const calls: string[] = [];
  const block = (name: string) => () => {
    calls.push(name);
    throw new Error(`unexpected network call: ${name}`);
  };
  const spies = [
    vi.spyOn(globalThis, 'fetch').mockImplementation(block('fetch') as never),
    vi.spyOn(http, 'request').mockImplementation(block('http.request') as never),
    vi.spyOn(http, 'get').mockImplementation(block('http.get') as never),
    vi.spyOn(https, 'request').mockImplementation(block('https.request') as never),
    vi.spyOn(https, 'get').mockImplementation(block('https.get') as never),
    vi.spyOn(net, 'connect').mockImplementation(block('net.connect') as never),
    vi.spyOn(dns, 'lookup').mockImplementation(block('dns.lookup') as never),
  ];
  try {
    const result = await fn();
    return { result, calls };
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
}
